import type { Client, ClientData } from '../../shared/clients'

export type Failure = 'signed-out' | 'not-found' | 'error'

export type SaveResult =
  { kind: 'saved'; client: Client } | { kind: 'duplicate'; matches: Client[] } | { kind: Failure }

async function request(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  return fetch(`/api/clients${path}`, {
    method,
    signal,
    redirect: 'manual',
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      ...(body !== undefined && { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function failure(response: Response): Failure {
  if (response.type === 'opaqueredirect' || response.status === 401) return 'signed-out'
  return response.status === 404 ? 'not-found' : 'error'
}

export type Loaded<T> = { kind: 'loaded'; value: T } | { kind: Failure }

async function load<T>(path: string, signal?: AbortSignal): Promise<Loaded<T>> {
  try {
    const response = await request(path, 'GET', undefined, signal)
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'loaded', value: (await response.json()) as T }
  } catch {
    return { kind: 'error' }
  }
}

export const searchClients = (query: string, signal?: AbortSignal) =>
  load<Client[]>(`?q=${encodeURIComponent(query)}`, signal)

export const getClient = (id: string, signal?: AbortSignal) =>
  load<Client>(`/${encodeURIComponent(id)}`, signal)

async function save(path: string, method: string, body: unknown): Promise<SaveResult> {
  try {
    const response = await request(path, method, body)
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
