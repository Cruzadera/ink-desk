// What importing a calendar would do with each entry, before anything is saved.
import { toStartsAt, type Appointment } from '../../shared/appointments'
import { parseCalendar, type CalendarEntry, type Skipped } from '../../shared/calendar'
import { fold, normalizePhone, type Client } from '../../shared/clients'

/** An entry as shown and corrected in the preview, with the id its appointment will have. */
export type Draft = CalendarEntry & { id: string }

/** The same entry gets the same id in every import, so it cannot be booked twice. */
async function appointmentId(key: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))
  const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  // Written like a UUID, which is what the API takes.
  return hex.slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}

export const readDrafts = (text: string): Promise<Draft[]> =>
  Promise.all(
    parseCalendar(text).map(async (entry) => ({ ...entry, id: await appointmentId(entry.key) })),
  )

export interface Existing {
  clients: Pick<Client, 'name' | 'phone'>[]
  appointments: Appointment[]
}

export type State =
  | { kind: 'skipped'; reason: Skipped }
  | { kind: 'imported' }
  /** `phone` is one that was typed and is not valid: having none is fine. */
  | { kind: 'incomplete'; missing: ('name' | 'phone')[] }
  /** The names of who else starts then, or has that phone. */
  | { kind: 'ready'; sameStart: string[]; sharedPhone: string[]; namesake?: Namesake }

/** Whose an entry without a phone is, going by its name. */
export type Namesake =
  /** A client already stored. */
  | { kind: 'existing'; name: string; phone: string }
  /** A new client, shared with other entries of the file. */
  | { kind: 'file'; name: string }
  /** Several clients have the name, so it cannot be told. */
  | { kind: 'several'; name: string }

export const sameName = (one: string, other: string) => fold(one.trim()) === fold(other.trim())

/** The stored clients of that name, plus those the other entries' phones would create. */
function findNamesake(
  name: string,
  others: Draft[],
  clients: Existing['clients'],
): Namesake | undefined {
  const stored = clients.filter((client) => sameName(client.name, name))
  const sharing = others.filter((other) => sameName(other.name, name))
  const storedPhones = new Set(stored.map((client) => normalizePhone(client.phone)))
  const newPhones = new Set(
    sharing
      .map((other) => normalizePhone(other.phone))
      .filter((phone) => phone !== null && !storedPhones.has(phone)),
  )
  if (stored.length + newPhones.size > 1) return { kind: 'several', name: name.trim() }
  const [client] = stored
  if (client) return { kind: 'existing', name: client.name, phone: client.phone }
  return sharing.length > 0 ? { kind: 'file', name: name.trim() } : undefined
}

export function review(drafts: Draft[], existing: Existing): State[] {
  const stored = new Set(existing.appointments.map((appointment) => appointment.id))
  const pending = drafts.filter((draft) => !draft.skipped && !stored.has(draft.id))

  return drafts.map((draft) => {
    if (stored.has(draft.id)) return { kind: 'imported' }
    if (draft.skipped) return { kind: 'skipped', reason: draft.skipped }
    const typed = draft.phone.trim() !== ''
    const phone = normalizePhone(draft.phone)
    const missing = [!draft.name.trim() && 'name', typed && !phone && 'phone'].filter(
      (field) => field !== false,
    ) as ('name' | 'phone')[]
    if (missing.length > 0) return { kind: 'incomplete', missing }

    const others = pending.filter((other) => other.id !== draft.id)
    const startsAt = toStartsAt(draft.date, draft.time)
    const sameStart = [
      ...existing.appointments
        .filter((other) => other.startsAt === startsAt && other.status !== 'cancelled')
        .map((other) => other.clientName),
      ...others
        .filter((other) => other.date === draft.date && other.time === draft.time)
        .map((other) => other.name || 'Sin nombre'),
    ]
    // Having no phone is never sharing one.
    const sharedPhone = [...existing.clients, ...others]
      .filter((other) => phone && normalizePhone(other.phone) === phone)
      .filter((other) => other.name.trim() && !sameName(other.name, draft.name))
      .map((other) => other.name)
    const namesake = phone ? undefined : findNamesake(draft.name, others, existing.clients)
    return { kind: 'ready', sameStart, sharedPhone: [...new Set(sharedPhone)], namesake }
  })
}

export interface Accepted {
  draft: Draft
  allowSameStart: boolean
  allowSharedPhone: boolean
  /** Without a phone and with several clients of that name: create one more. */
  allowSharedName: boolean
}

/** Something to look at before the entry is saved. */
export const hasWarning = (draft: Draft, state: Extract<State, { kind: 'ready' }>) =>
  !draft.tattoo ||
  state.sameStart.length > 0 ||
  state.sharedPhone.length > 0 ||
  state.namesake?.kind === 'several'

/** Without a warning an entry is ticked from the start; with one, only if the user ticks it. */
export const isTicked = (draft: Draft, state: State, choice: boolean | undefined) =>
  state.kind === 'ready' && (choice ?? !hasWarning(draft, state))

/** The entries to save: a tick on an entry with a warning accepts it. */
export const accepted = (
  drafts: Draft[],
  states: State[],
  choices: Record<string, boolean>,
): Accepted[] =>
  drafts.flatMap((draft, i) => {
    const state = states[i]!
    if (state.kind !== 'ready' || !isTicked(draft, state, choices[draft.id])) return []
    return {
      draft,
      allowSameStart: state.sameStart.length > 0,
      allowSharedPhone: state.sharedPhone.length > 0,
      allowSharedName: state.namesake?.kind === 'several',
    }
  })
