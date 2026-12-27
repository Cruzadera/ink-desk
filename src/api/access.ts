import type { Context, MiddlewareHandler } from 'hono'
import { verifyWithJwks } from 'hono/jwt'
import type { Database, FileStore } from './images/storage'

export interface ApiEnv {
  APP_ENV: string
  DB: Database
  FILES: FileStore
  /** Team domain, for example `https://<team>.cloudflareaccess.com`. */
  ACCESS_TEAM_DOMAIN?: string
  /** Application Audience (AUD) tag of the Access application. */
  ACCESS_AUD?: string
  /** Comma-separated emails of the accounts allowed in. */
  ACCESS_ALLOWED_EMAILS?: string
}

type ApiContext = Context<{ Bindings: ApiEnv }>

const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]']

// Development has no Access in front of it. Both conditions are required, so a local
// configuration that ends up deployed stays closed.
function isLocalDevelopment(c: ApiContext): boolean {
  return c.env.APP_ENV === 'local' && LOOPBACK_HOSTS.includes(new URL(c.req.url).hostname)
}

function parseEmails(list = ''): string[] {
  return list
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

const unauthorized = (c: ApiContext) => c.json({ error: 'unauthorized' }, 401)
const unavailable = (c: ApiContext) => c.json({ error: 'access_unavailable' }, 503)

async function fetchTeamKeys(teamDomain: string) {
  const response = await fetch(`${teamDomain}/cdn-cgi/access/certs`)
  if (!response.ok) throw new Error(`Access keys request failed with ${response.status}`)
  const body = (await response.json()) as { keys?: unknown }
  if (!Array.isArray(body.keys)) throw new Error('Access keys response has no keys')
  return body.keys as JsonWebKey[]
}

/**
 * Validates the Cloudflare Access token on every API request (DT05). Access already filters at
 * the edge; this keeps the API closed if that policy is missing or too wide.
 */
export const requireAllowedAccount: MiddlewareHandler<{ Bindings: ApiEnv }> = async (c, next) => {
  if (isLocalDevelopment(c)) return next()

  const { ACCESS_TEAM_DOMAIN, ACCESS_AUD, ACCESS_ALLOWED_EMAILS } = c.env
  const allowed = parseEmails(ACCESS_ALLOWED_EMAILS)
  if (!ACCESS_TEAM_DOMAIN || !ACCESS_AUD || allowed.length === 0) return unavailable(c)

  const token = c.req.header('Cf-Access-Jwt-Assertion')
  if (!token) return unauthorized(c)

  const teamDomain = ACCESS_TEAM_DOMAIN.replace(/\/+$/, '')
  let keys: JsonWebKey[]
  try {
    keys = await fetchTeamKeys(teamDomain)
  } catch (error) {
    console.error(error)
    return unavailable(c)
  }

  let payload
  try {
    payload = await verifyWithJwks(token, {
      keys,
      allowedAlgorithms: ['RS256'],
      verification: { iss: teamDomain, aud: ACCESS_AUD },
    })
  } catch {
    return unauthorized(c)
  }
  // The library only checks `exp` when present; a session must always expire.
  if (typeof payload.exp !== 'number') return unauthorized(c)

  const { email } = payload
  if (typeof email !== 'string' || !allowed.includes(email.toLowerCase())) {
    return c.json({ error: 'forbidden' }, 403)
  }
  return next()
}
