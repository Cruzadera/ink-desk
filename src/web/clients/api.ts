import type { Client, ClientContents, ClientData, ListedClient } from '../../shared/clients'
import { failure, load, request, type Failure } from '../api'

export type { Failure, Loaded } from '../api'

export type SaveResult =
  { kind: 'saved'; client: Client } | { kind: 'duplicate'; matches: Client[] } | { kind: Failure }

export const searchClients = (query: string, signal?: AbortSignal) =>
  load<ListedClient[]>(`/clients?q=${encodeURIComponent(query)}`, signal)

/** Every client, the archived ones included. */
export const listEveryClient = (signal?: AbortSignal) =>
  load<ListedClient[]>('/clients?archived=include', signal)

export const getClient = (id: string, signal?: AbortSignal) =>
  load<Client>(`/clients/${encodeURIComponent(id)}`, signal)

async function save(path: string, method: string, body: unknown): Promise<SaveResult> {
  try {
    const response = await request(`/clients${path}`, method, body)
    if (response.status === 409) {
      const { matches } = (await response.json()) as { matches: Client[] }
      return { kind: 'duplicate', matches }
    }
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'saved', client: (await response.json()) as Client }
  } catch {
    return { kind: 'error' }
  }
}

/** Creates the client, or edits it when there is an id. */
export const saveClient = (data: ClientData & { allowDuplicate?: boolean }, id?: string) =>
  id ? save(`/${encodeURIComponent(id)}`, 'PUT', data) : save('', 'POST', data)

export const setArchived = (id: string, archived: boolean) =>
  save(`/${encodeURIComponent(id)}/archived`, 'PUT', { archived })

/** What deleting the client would remove. */
export const getClientContents = (id: string) =>
  load<ClientContents>(`/clients/${encodeURIComponent(id)}/deletion`)

export async function deleteClient(id: string): Promise<{ kind: 'deleted' } | { kind: Failure }> {
  try {
    const response = await request(`/clients/${encodeURIComponent(id)}`, 'DELETE')
    return { kind: response.ok ? 'deleted' : failure(response) }
  } catch {
    return { kind: 'error' }
  }
}
