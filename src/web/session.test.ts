import { describe, expect, it } from 'vitest'
import { readSession } from './session'

const json = (body: unknown, status = 200) => Response.json(body, { status })

describe('readSession', () => {
  it('reports the environment of a valid session', async () => {
    const response = json({ status: 'ok', environment: 'production' })

    expect(await readSession(response)).toEqual({ kind: 'ok', environment: 'production' })
  })

  it.each([
    ['a 401', json({ error: 'unauthorized' }, 401), 'signed-out'],
    // What fetch returns with redirect: 'manual' when Access sends the browser to its login page.
    ['a login redirect', { type: 'opaqueredirect', status: 0 } as Response, 'signed-out'],
    ['a 403', json({ error: 'forbidden' }, 403), 'forbidden'],
    ['a server failure', json({ error: 'access_unavailable' }, 503), 'error'],
    ['an unexpected body', json({ hello: 'world' }), 'error'],
    ['a non-JSON body', new Response('<html>'), 'error'],
  ])('reads %s', async (_, response, kind) => {
    expect(await readSession(response)).toEqual({ kind })
  })
})
