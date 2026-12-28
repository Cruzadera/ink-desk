import type { Context } from 'hono'
import type { ApiEnv } from './access'

type ApiContext = Context<{ Bindings: ApiEnv }>

// A JSON content type makes a cross-site request need a preflight, which is never granted.
export const isJson = (c: ApiContext) =>
  c.req.header('Content-Type')?.startsWith('application/json')

export async function readJson(c: ApiContext): Promise<Record<string, unknown> | null> {
  const body: unknown = await c.req.json().catch(() => null)
  return typeof body === 'object' && body ? (body as Record<string, unknown>) : null
}
