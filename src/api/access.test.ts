import { sign } from 'hono/jwt'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { app } from './app'

const TEAM = 'https://studio.cloudflareaccess.com'
const AUD = 'app-audience-tag'
const EMAIL = 'artist@example.com'
const env = {
  APP_ENV: 'production',
  ACCESS_TEAM_DOMAIN: TEAM,
  ACCESS_AUD: AUD,
  ACCESS_ALLOWED_EMAILS: EMAIL,
}
const ORIGIN = 'https://inkdesk.example.com'
const RSA = {
  name: 'RSASSA-PKCS1-v1_5',
  modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]),
  hash: 'SHA-256',
}

type Jwk = JsonWebKey & { kid: string; alg: string }

async function createKeys(kid: string): Promise<{ privateKey: Jwk; publicKey: Jwk }> {
  const pair = await crypto.subtle.generateKey(RSA, true, ['sign', 'verify'])
  const exportJwk = async (key: CryptoKey) => ({
    ...(await crypto.subtle.exportKey('jwk', key)),
    kid,
    alg: 'RS256',
  })
  return {
    privateKey: await exportJwk(pair.privateKey),
    publicKey: await exportJwk(pair.publicKey),
  }
}

describe('API authorization', () => {
  let trusted: Awaited<ReturnType<typeof createKeys>>
  let foreign: Awaited<ReturnType<typeof createKeys>>
  const jwks = vi.fn<(url: string) => Promise<Response>>()
  const now = () => Math.floor(Date.now() / 1000)

  beforeAll(async () => {
    trusted = await createKeys('key-1')
    foreign = await createKeys('key-1')
  })

  beforeEach(() => {
    jwks.mockReset()
    jwks.mockImplementation(async () => Response.json({ keys: [trusted.publicKey] }))
    vi.stubGlobal('fetch', jwks)
  })

  afterAll(() => {
    vi.unstubAllGlobals()
  })

  function token(claims: Record<string, unknown> = {}, key = trusted.privateKey) {
    const payload = { iss: TEAM, aud: [AUD], email: EMAIL, exp: now() + 600, ...claims }
    return sign(payload, key, 'RS256')
  }

  async function get(path: string, assertion?: string, bindings: object = env, origin = ORIGIN) {
    const headers: Record<string, string> = assertion
      ? { 'Cf-Access-Jwt-Assertion': assertion }
      : {}
    return app.request(`${origin}${path}`, { headers }, bindings)
  }

  it('lets the authorized account in, checking the team keys', async () => {
    const response = await get('/api/health', await token({ email: 'Artist@Example.com' }))

    expect(response.status).toBe(200)
    expect(jwks).toHaveBeenCalledWith(`${TEAM}/cdn-cgi/access/certs`)
  })

  it.each([EMAIL, 'developer@example.com'])('lets %s in when several are listed', async (email) => {
    const bindings = { ...env, ACCESS_ALLOWED_EMAILS: ` ${EMAIL}, Developer@Example.com ,` }

    expect((await get('/api/health', await token({ email }), bindings)).status).toBe(200)
    const other = await token({ email: 'other@example.com' })
    expect((await get('/api/health', other, bindings)).status).toBe(403)
  })

  it('fails closed when the list has no email', async () => {
    const response = await get('/api/health', await token(), {
      ...env,
      ACCESS_ALLOWED_EMAILS: ' , ',
    })

    expect(response.status).toBe(503)
  })

  it('redirects to the app after signing in', async () => {
    const response = await get('/api/login', await token())

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/')
  })

  it.each(['/api', '/api/health', '/api/login', '/api/missing'])(
    'denies %s without a session',
    async (path) => {
      const response = await get(path)

      expect(response.status).toBe(401)
      expect(await response.json()).toEqual({ error: 'unauthorized' })
    },
  )

  it.each([
    ['expired', () => token({ exp: now() - 1 })],
    ['without expiry', () => token({ exp: undefined })],
    ['for another application', () => token({ aud: ['other'] })],
    ['from another team', () => token({ iss: 'https://evil.cloudflareaccess.com' })],
    ['signed with another key', () => token({}, foreign.privateKey)],
    ['malformed', async () => 'not-a-token'],
  ])('denies a token %s', async (_, create) => {
    expect((await get('/api/health', await create())).status).toBe(401)
  })

  it('denies an unsigned token and a bare Access cookie', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const claims = { iss: TEAM, aud: [AUD], email: EMAIL, exp: now() + 600 }
    const unsigned = `${encode({ alg: 'none', typ: 'JWT', kid: 'key-1' })}.${encode(claims)}.`
    const headers = { cookie: `CF_Authorization=${await token()}` }

    expect((await get('/api/health', unsigned)).status).toBe(401)
    expect((await app.request(`${ORIGIN}/api/health`, { headers }, env)).status).toBe(401)
  })

  it.each([
    ['another account', { email: 'other@example.com' }],
    ['a token without email', { email: undefined }],
  ])('forbids %s', async (_, claims) => {
    const response = await get('/api/health', await token(claims))

    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ error: 'forbidden' })
  })

  it.each(['ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'ACCESS_ALLOWED_EMAILS'])(
    'fails closed when %s is missing',
    async (name) => {
      const response = await get('/api/health', await token(), { ...env, [name]: undefined })

      expect(response.status).toBe(503)
      expect(await response.json()).toEqual({ error: 'access_unavailable' })
    },
  )

  it('fails closed when the team keys cannot be fetched', async () => {
    jwks.mockImplementation(async () => new Response('down', { status: 500 }))

    expect((await get('/api/health', await token())).status).toBe(503)
  })

  it.each(['http://localhost:5173', 'http://127.0.0.1:5173'])(
    'needs no token in local development on %s',
    async (origin) => {
      const response = await get('/api/health', undefined, { APP_ENV: 'local' }, origin)

      expect(response.status).toBe(200)
    },
  )

  it('does not open a local configuration served from a public host', async () => {
    const response = await get('/api/health', undefined, { APP_ENV: 'local' })

    expect(response.status).toBe(503)
  })

  it('does not trust a loopback host in production', async () => {
    const response = await get('/api/health', undefined, env, 'http://localhost')

    expect(response.status).toBe(401)
  })
})
