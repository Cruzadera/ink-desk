// Reads a calendar export (.ics). The way an entry is written is assumed: see docs/calendar-import.md.
import { formatTime, studioDate, toStartsAt } from './appointments'
import { fold, normalizePhone } from './clients'

/** Why an event is listed but cannot be imported. */
export type Skipped = 'reservation' | 'cancelled' | 'recurring' | 'all-day' | 'bad-time'

export interface CalendarEntry {
  /** The same for the same event in every export. */
  key: string
  /** Empty when the entry does not say it. */
  name: string
  /** International form, or empty when there is none or more than one. */
  phone: string
  description: string
  /** Studio date and time; the time is empty when the event has none. */
  date: string
  time: string
  skipped: Skipped | null
  /** Whether the title or the description refers to a tattoo. */
  tattoo: boolean
}

interface Property {
  value: string
  params: string
}

/** The properties of each event, leaving out what is nested in it, such as reminders. */
function events(text: string): Map<string, Property>[] {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)
  if (!lines.includes('BEGIN:VCALENDAR')) throw new Error('not_a_calendar')

  const found: Map<string, Property>[] = []
  let event: Map<string, Property> | null = null
  let nested = 0
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') event = new Map()
    else if (line === 'END:VEVENT') {
      if (event) found.push(event)
      event = null
    } else if (event) {
      if (line.startsWith('BEGIN:')) nested++
      else if (line.startsWith('END:')) nested--
      else if (nested === 0) {
        const [, name, params, value] =
          /^([A-Za-z0-9-]+)((?:;(?:"[^"]*"|[^":;])*)*):(.*)$/.exec(line) ?? []
        if (name) event.set(name.toUpperCase(), { value: value!, params: params! })
      }
    }
  }
  return found
}

const unescape = (text: string) =>
  text.replace(/\\([\\;,nN])/g, (_, char: string) => (char.toLowerCase() === 'n' ? '\n' : char))

const plain = (html: string) =>
  html
    .replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')

// Whole words, looked for without case or accents: see docs/calendar-import.md.
const TATTOO = /\b(?:tattoo|tatto|tatu|tatuaje)s?\b/
const RESERVATION = /\breservations?\b/
// The same tattoo words as written in a title, with a following «de» or «para».
const TATTOO_IN_NAME =
  /\s*(?<![\p{L}\p{N}])(?:tattoo|tatto|tat[uú]|tatuaje)s?(?![\p{L}\p{N}])(?:\s+(?:de|para)(?![\p{L}\p{N}]))?\s*/giu

const PHONE = /(?<![\d+])(?:\+|00)?\d(?:[ .()-]?\d){7,14}(?!\d)/g
const LABEL = /^(?:tel[eé]fono|tel|tlf|tfno|m[oó]vil|phone)\.?:?$/i
const EDGES = /^[\s\-–—.:,;]+|[\s\-–—:,;]+$/g

const phonesIn = (text: string) =>
  (text.match(PHONE) ?? []).map(normalizePhone).filter((phone) => phone !== null)

/** Puts a mark where each phone was, so the text around it can be told apart. */
const cutPhones = (text: string, mark: string) =>
  text.replace(PHONE, (found) => (normalizePhone(found) ? mark : found))

const tidy = (parts: string[]) =>
  parts.map((part) => part.replace(EDGES, '')).filter((part) => part && !LABEL.test(part))

function read(summary: string, description: string, location: string) {
  const phones = new Set([summary, description, location].flatMap(phonesIn))
  const parts = tidy(cutPhones(summary, '|').split(/\s*[|,;:()/]\s*|\s+[-–—]\s+/))
  // «Tattoo Ángel» is about Ángel: the first part with more than tattoo words names the client.
  const names = parts.map((part) => tidy([part.replace(TATTOO_IN_NAME, ' ')])[0] ?? '')
  const at = names.findIndex(Boolean)
  const name = names[at] ?? ''
  const extra = at < 0 ? [] : parts.slice(at + 1)
  const lines = tidy(cutPhones(description, ' ').split('\n'))
  return {
    name,
    phone: phones.size === 1 ? [...phones][0]! : '',
    description: [...extra, ...lines].join(' · '),
  }
}

const wallClock = (zone: string) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    dateStyle: 'short',
    timeStyle: 'medium',
  })

/** The instant of a wall time, written as if it were UTC, in a zone; null if there is none. */
function inZone(wall: number, zone: string): number | null {
  let format: Intl.DateTimeFormat
  try {
    format = wallClock(zone)
  } catch {
    return null
  }
  const offset = (instant: number) =>
    Date.parse(`${format.format(instant).replace(' ', 'T')}Z`) - instant
  const instant = wall - offset(wall - offset(wall))
  return instant + offset(instant) === wall ? instant : null
}

type Start = Pick<CalendarEntry, 'date' | 'time' | 'skipped'>

function readStart(start: Property | undefined): Start {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z?))?$/.exec(start?.value ?? '')
  if (!match) return { date: '', time: '', skipped: 'bad-time' }
  const [, year, month, day, hour, minute, , utc] = match
  const date = `${year}-${month}-${day}`
  if (!hour) return { date, time: '', skipped: 'all-day' }

  const wall = Date.parse(`${date}T${hour}:${minute}:00Z`)
  // A time without a zone is the studio's.
  const zone = /;TZID="?([^";]+)"?/.exec(start!.params)?.[1] ?? 'Europe/Madrid'
  const instant = utc ? wall : inZone(wall, zone)
  if (instant === null || Number.isNaN(instant)) return { date, time: '', skipped: 'bad-time' }

  const studio = {
    date: studioDate(new Date(instant)),
    time: formatTime(new Date(instant).toISOString()),
  }
  // A time repeated by the autumn clock change can only be booked the first time it happens.
  const same = toStartsAt(studio.date, studio.time) === new Date(instant).toISOString()
  return { ...studio, skipped: same ? null : 'bad-time' }
}

export function parseCalendar(text: string): CalendarEntry[] {
  return events(text).map((event) => {
    const value = (name: string) => unescape(event.get(name)?.value ?? '')
    const start = readStart(event.get('DTSTART'))
    const description = plain(value('DESCRIPTION'))
    const about = fold(`${value('SUMMARY')}\n${description}`)
    // A reservation comes first: the other reasons may ask for it to be added by hand.
    const skipped: Skipped | null = RESERVATION.test(about)
      ? 'reservation'
      : value('STATUS') === 'CANCELLED'
        ? 'cancelled'
        : event.has('RRULE')
          ? 'recurring'
          : start.skipped
    const id = value('UID') || `${value('DTSTART')} ${value('SUMMARY')}`
    return {
      key: `${id} ${value('RECURRENCE-ID')}`.trim(),
      ...read(value('SUMMARY'), description, value('LOCATION')),
      ...start,
      skipped,
      tattoo: TATTOO.test(about),
    }
  })
}
