// Saves the accepted entries with the same requests as the screens, so the same rules apply.
import { bookAppointment, getAppointment, listAppointments } from '../appointments/api'
import type { Failure, Loaded } from '../api'
import { fold, type Client } from '../../shared/clients'
import { listEveryClient, saveClient } from '../clients/api'
import { listProjects, updateProject } from '../projects/api'
import { sameName, type Accepted, type Draft, type Existing } from './plan'

/** Every appointment and client, to tell what the file would repeat. A studio has few. */
export async function loadExisting(
  drafts: Draft[],
  signal?: AbortSignal,
): Promise<Loaded<Existing>> {
  if (drafts.length === 0) return { kind: 'loaded', value: { clients: [], appointments: [] } }
  const [appointments, clients] = await Promise.all([
    listAppointments('2000-01-01', '2099-12-31', signal),
    listEveryClient(signal),
  ])
  if (appointments.kind !== 'loaded') return appointments
  if (clients.kind !== 'loaded') return clients
  return { kind: 'loaded', value: { appointments: appointments.value, clients: clients.value } }
}

export type Outcome =
  'saved' | 'already' | 'same-start' | 'one-session' | 'shared-phone' | 'shared-name' | Failure

type Found =
  { kind: 'saved'; client: Pick<Client, 'id'> } | { kind: 'shared-phone' | 'shared-name' | Failure }

/** The client of that phone and name, or a new one. */
async function clientByPhone(
  name: string,
  phone: string,
  allowSharedPhone: boolean,
): Promise<Found> {
  const data = { name, phone, notes: '' }
  let client = await saveClient(data)
  if (client.kind === 'duplicate') {
    const own = client.matches.find((match) => sameName(match.name, name))
    if (own) return { kind: 'saved', client: own }
    if (!allowSharedPhone) return { kind: 'shared-phone' }
    client = await saveClient({ ...data, allowDuplicate: true })
  }
  return client.kind === 'duplicate' ? { kind: 'error' } : client
}

/**
 * Without a phone, the client is the one of that name. `added` holds those this run created for
 * names several clients have, so their entries share one.
 */
async function clientByName(
  name: string,
  allowSharedName: boolean,
  added: Map<string, Client>,
): Promise<Found> {
  const earlier = added.get(fold(name))
  if (earlier && allowSharedName) return { kind: 'saved', client: earlier }
  const clients = await listEveryClient()
  if (clients.kind !== 'loaded') return clients
  const namesakes = clients.value.filter((client) => sameName(client.name, name))
  if (!allowSharedName) {
    if (namesakes.length > 1) return { kind: 'shared-name' }
    if (namesakes[0]) return { kind: 'saved', client: namesakes[0] }
  }
  // A missing phone is never a repeated one, so the server does not warn.
  const client = await saveClient({ name, phone: '', notes: '' })
  if (client.kind === 'duplicate') return { kind: 'error' }
  if (client.kind === 'saved' && allowSharedName) added.set(fold(name), client.client)
  return client
}

async function saveEntry(entry: Accepted, added: Map<string, Client>): Promise<Outcome> {
  const { draft, allowSameStart, allowSharedPhone, allowSharedName } = entry
  // Asked first, so importing again creates no client or tattoo either.
  const found = await getAppointment(draft.id)
  if (found.kind === 'loaded') return 'already'
  if (found.kind !== 'not-found') return found.kind

  const name = draft.name.trim()
  // A client chosen in the preview is used as it is.
  const client: Found = draft.link
    ? { kind: 'saved', client: { id: draft.link } }
    : draft.phone.trim()
      ? await clientByPhone(name, draft.phone, allowSharedPhone)
      : await clientByName(name, allowSharedName, added)
  if (client.kind !== 'saved') return client.kind

  // Sessions with the same description are of one tattoo, unless kept apart; without one, each
  // gets its own.
  const description = draft.description.trim()
  const sessions = entry.saveAs === 'sessions'
  let projectId: string | undefined
  if (description && entry.saveAs !== 'separate') {
    const projects = await listProjects(client.client.id)
    if (projects.kind !== 'loaded') return projects.kind
    const matches = projects.value.filter((own) => sameName(own.description, description))
    const own = matches.find((match) => match.multiSession) ?? matches[0]
    // One of one session becomes one of several if chosen, or if it has its appointment already.
    if (own && !own.multiSession && (sessions || !own.bookable)) {
      const changed = await updateProject(own.id, { ...own, multiSession: true })
      if (changed.kind !== 'saved')
        return changed.kind === 'several-sessions' ? 'error' : changed.kind
    }
    projectId = own?.id
  }

  const result = await bookAppointment({
    id: draft.id,
    date: draft.date,
    time: draft.time,
    priceCents: null,
    status: 'pending',
    allowSameStart,
    ...(projectId
      ? { projectId }
      : { clientId: client.client.id, description, multiSession: sessions }),
  })
  return result.kind === 'already-saved' ? 'already' : result.kind
}

/**
 * One after another, stopping if the server cannot be reached: importing again continues. Entries
 * with a phone go first, so those without one find the client they create.
 */
export async function saveEntries(entries: Accepted[], onProgress?: (done: number) => void) {
  const results: { draft: Draft; outcome: Outcome }[] = []
  const added = new Map<string, Client>()
  const withoutPhone = (entry: Accepted) => Number(!entry.draft.phone.trim())
  for (const entry of [...entries].sort((a, b) => withoutPhone(a) - withoutPhone(b))) {
    const outcome = await saveEntry(entry, added)
    results.push({ draft: entry.draft, outcome })
    if (outcome === 'error' || outcome === 'signed-out') break
    onProgress?.(results.length)
  }
  return results
}
