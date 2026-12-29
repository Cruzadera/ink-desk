export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

/** A session of a tattoo, with what identifies it on screen. There is no duration. */
export interface Appointment {
  id: string
  projectId: string
  clientId: string
  clientName: string
  projectDescription: string
  /** Whether its tattoo is done in several sessions. */
  multiSession: boolean
  /** Its place by date among the sessions of such a tattoo; null if it has one, or is cancelled. */
  sessionNumber: number | null
  /** UTC, in ISO form. */
  startsAt: string
  /** In euro cents, informative only; null when not agreed yet. */
  priceCents: number | null
  status: AppointmentStatus
  /** Notes of this session alone. */
  notes: string
  /** Grows with every change: an edit says which one it was made from. */
  version: number
  /** The image that identifies the tattoo, if it has one. */
  coverImageId: string | null
}

export const MAX_PRICE_CENTS = 99_999_999

const STUDIO_ZONE = 'Europe/Madrid'

const wallClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: STUDIO_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
})

/**
 * The UTC instant of a date and time of the studio, or null if there is no such moment.
 * A time repeated by the autumn clock change means its first occurrence.
 */
export function toStartsAt(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const asUtc = Date.parse(`${date}T${time}:00Z`)
  if (Number.isNaN(asUtc)) return null
  // Madrid is one or two hours ahead: the summer offset is tried first, as it is the earlier one.
  for (const hours of [2, 1]) {
    const instant = new Date(asUtc - hours * 3_600_000)
    if (wallClock.format(instant) === `${date} ${time}`) return instant.toISOString()
  }
  return null
}

const startFormat = new Intl.DateTimeFormat('es-ES', {
  timeZone: STUDIO_ZONE,
  dateStyle: 'full',
  timeStyle: 'short',
})

export const formatStart = (startsAt: string) => startFormat.format(new Date(startsAt))

const clock = new Intl.DateTimeFormat('es-ES', {
  timeZone: STUDIO_ZONE,
  hour: '2-digit',
  minute: '2-digit',
})

export const formatTime = (startsAt: string) => clock.format(new Date(startsAt))

/** The studio date (YYYY-MM-DD) of an instant. */
export const studioDate = (instant: string | Date) =>
  wallClock.format(new Date(instant)).slice(0, 10)

// Calendar dates have no time zone: they are counted as UTC days, which all last the same.
const asDate = (date: string) => new Date(`${date}T12:00:00Z`)

export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = asDate(text)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text)
}

export function addDays(date: string, days: number): string {
  const moved = asDate(date)
  moved.setUTCDate(moved.getUTCDate() + days)
  return moved.toISOString().slice(0, 10)
}

/** The seven dates of the week of `date`, Monday first. */
export function weekOf(date: string): string[] {
  const monday = addDays(date, -((asDate(date).getUTCDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, day) => addDays(monday, day))
}

/** The same day `months` away, or the last one of that month when it is shorter. */
export function addMonths(date: string, months: number): string {
  const first = asDate(`${date.slice(0, 7)}-01`)
  first.setUTCMonth(first.getUTCMonth() + months)
  const end = new Date(first)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  const day = Math.min(Number(date.slice(8)), end.getUTCDate())
  return addDays(first.toISOString().slice(0, 10), day - 1)
}

/** The dates of the whole weeks that cover the month of `date`, Monday first. */
export function monthGrid(date: string): string[] {
  const first = `${date.slice(0, 7)}-01`
  const last = addDays(addMonths(first, 1), -1)
  const end = weekOf(last)[6]!
  const days = [weekOf(first)[0]!]
  while (days.at(-1)! < end) days.push(addDays(days.at(-1)!, 1))
  return days
}

const dayPart = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' })
  return (date: string) => format.format(asDate(date))
}

export const formatWeekday = dayPart({ weekday: 'short' })
export const formatLongDay = dayPart({ weekday: 'long', day: 'numeric', month: 'long' })
export const formatMonth = dayPart({ month: 'long', year: 'numeric' })

const weekRange = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
})

export const formatWeek = (date: string) => {
  const week = weekOf(date)
  return weekRange.formatRange(asDate(week[0]!), asDate(week[6]!))
}

const weekRangeWithYear = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

/** For periods far enough back that the year is not obvious. */
export const formatWeekWithYear = (date: string) => {
  const week = weekOf(date)
  return weekRangeWithYear.formatRange(asDate(week[0]!), asDate(week[6]!))
}

/** Cents of a price typed in euros, null when left empty, undefined when it is not a price. */
export function parsePrice(typed: string): number | null | undefined {
  const compact = typed.replace(/[\s€]/g, '')
  if (!compact) return null
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(compact)
  if (!match) return undefined
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents <= MAX_PRICE_CENTS ? cents : undefined
}

export function formatPrice(cents: number | null): string {
  if (cents === null) return 'Sin precio'
  const rest = cents % 100
  return `${Math.floor(cents / 100)}${rest ? `,${String(rest).padStart(2, '0')}` : ''} €`
}
