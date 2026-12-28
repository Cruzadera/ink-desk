export type Failure = 'signed-out' | 'not-found' | 'error'

export type Loaded<T> = { kind: 'loaded'; value: T } | { kind: Failure }

export function request(path: string, method = 'GET', body?: unknown, signal?: AbortSignal) {
  return fetch(`/api${path}`, {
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

export function failure(response: Response): Failure {
  if (response.type === 'opaqueredirect' || response.status === 401) return 'signed-out'
  return response.status === 404 ? 'not-found' : 'error'
}

export async function load<T>(path: string, signal?: AbortSignal): Promise<Loaded<T>> {
  try {
    const response = await request(path, 'GET', undefined, signal)
    if (!response.ok) return { kind: failure(response) }
    return { kind: 'loaded', value: (await response.json()) as T }
  } catch {
    return { kind: 'error' }
  }
}
