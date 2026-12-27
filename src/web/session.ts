import { isHealth } from '../shared/health'
import type { HealthState } from './HealthStatus'

/** Reads the answer of a protected endpoint as the state of the current session. */
export async function readSession(response: Response): Promise<HealthState> {
  // Access answers an expired session with a redirect to its login page.
  if (response.type === 'opaqueredirect' || response.status === 401) return { kind: 'signed-out' }
  if (response.status === 403) return { kind: 'forbidden' }

  const body: unknown = await response.json().catch(() => null)
  if (!response.ok || !isHealth(body)) return { kind: 'error' }
  return { kind: 'ok', environment: body.environment }
}
