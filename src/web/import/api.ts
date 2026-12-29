// Saves the accepted entries with the same requests as the screens, so the same rules apply.
import { bookAppointment, getAppointment, listAppointments } from '../appointments/api'
import type { Failure, Loaded } from '../api'
import { saveClient, searchClients } from '../clients/api'
import { listProjects } from '../projects/api'
import { sameName, type Accepted, type Draft, type Existing } from './plan'

/** Every appointment and client, to tell what the file would repeat. A studio has few. */
export async function loadExisting(
  drafts: Draft[],
  signal?: AbortSignal,
): Promise<Loaded<Existing>> {
  if (drafts.length === 0) return { kind: 'loaded', value: { clients: [], appointments: [] } }
  const [appointments, clients] = await Promise.all([
    listAppointments('2000-01-01', '2099-12-31', signal),
    searchClients('', signal),
  ])
  if (appointments.kind !== 'loaded') return appointments
  if (clients.kind !== 'loaded') return clients
  return { kind: 'loaded', value: { appointments: appointments.value, clients: clients.value } }
}

export type Outcome = 'saved' | 'already' | 'same-start' | 'shared-phone' | Failure

async function saveEntry({ draft, allowSameStart, allowSharedPhone }: Accepted): Promise<Outcome> {
  // Asked first, so importing again creates no client or tattoo either.
  const found = await getAppointment(draft.id)
  if (found.kind === 'loaded') return 'already'
  if (found.kind !== 'not-found') return found.kind

  const data = { name: draft.name.trim(), phone: draft.phone, notes: '' }
  let client = await saveClient(data)
  if (client.kind === 'duplicate') {
    const own = client.matches.find((match) => sameName(match.name, data.name))
    if (own) client = { kind: 'saved', client: own }
    else if (allowSharedPhone) client = await saveClient({ ...data, allowDuplicate: true })
    else return 'shared-phone'
  }
  if (client.kind !== 'saved') return client.kind === 'duplicate' ? 'error' : client.kind

  // Sessions with the same description are of one tattoo; without one, each gets its own.
  const description = draft.description.trim()
  let projectId: string | undefined
  if (description) {
    const projects = await listProjects(client.client.id)
    if (projects.kind !== 'loaded') return projects.kind
    projectId = projects.value.find((own) => sameName(own.description, description))?.id
  }

  const result = await bookAppointment({
    id: draft.id,
    date: draft.date,
    time: draft.time,
    priceCents: null,
    status: 'pending',
    allowSameStart,
    ...(projectId ? { projectId } : { clientId: client.client.id, description }),
  })
  return result.kind === 'already-saved' ? 'already' : result.kind
}

/** One after another, stopping if the server cannot be reached: importing again continues. */
export async function saveEntries(entries: Accepted[], onProgress?: (done: number) => void) {
  const results: { draft: Draft; outcome: Outcome }[] = []
  for (const entry of entries) {
    const outcome = await saveEntry(entry)
    results.push({ draft: entry.draft, outcome })
    if (outcome === 'error' || outcome === 'signed-out') break
    onProgress?.(results.length)
  }
  return results
}
