import { serve, type ServerType } from '@hono/node-server'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { app } from './app'

// Portability proof (APP-02): the Worker API served over real HTTP by plain Node.
describe('API running on Node, outside Workers', () => {
  let server: ServerType
  let origin: string

  beforeAll(async () => {
    origin = await new Promise((resolve) => {
      server = serve(
        { fetch: (request) => app.fetch(request, { APP_ENV: 'local' }), port: 0 },
        ({ port }) => resolve(`http://localhost:${port}`),
      )
    })
  })

  afterAll(() => {
    server.close()
  })

  it('reports health and the configured environment', async () => {
    const response = await fetch(`${origin}/api/health`)

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ status: 'ok', environment: 'local' })
  })

  it('answers unknown API routes with a JSON 404', async () => {
    const response = await fetch(`${origin}/api/missing`)

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({ error: 'not_found' })
  })
})

it('keeps every answer with data out of the device caches', async () => {
  for (const path of ['/api/health', '/api/missing']) {
    const response = await app.request(`http://localhost${path}`, {}, { APP_ENV: 'local' })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  }
})
