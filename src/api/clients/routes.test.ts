import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import type { Client } from '../../shared/clients'
import { app } from '../app'
import type { ApiEnv } from '../access'

const lucia = { name: 'Lucía Pérez', phone: '600 11 22 33', notes: 'Fictitious' }

// Runs against the local D1 emulation.
describe('clients', () => {
  let platform: PlatformProxy<ApiEnv>
  let env: ApiEnv

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
    env = { ...platform.env, APP_ENV: 'local' }
    // The client list also reads their tattoos and images.
    for (const name of ['0001_images', '0002_clients', '0003_projects']) {
      const sql = await readFile(`migrations/${name}.sql`, 'utf8')
      for (const statement of sql.replace(/^--.*$/gm, '').split(';')) {
        if (statement.trim()) await env.DB.prepare(statement).run()
      }
    }
  }, 30_000)

  beforeEach(async () => {
    await env.DB.prepare('DELETE FROM clients').run()
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const request = (path: string, init?: RequestInit, bindings = env) =>
    app.request(`http://localhost/api/clients${path}`, init, bindings)

  const send = (method: string, path: string, body: unknown, type = 'application/json') =>
    request(path, { method, headers: { 'Content-Type': type }, body: JSON.stringify(body) })

  const create = async (body: unknown = lucia) =>
    (await (await send('POST', '', body)).json()) as Client

  const names = async (query = '') =>
    ((await (await request(query)).json()) as Client[]).map((client) => client.name)

  it('creates a client with a system id and a normalized phone', async () => {
    const response = await send('POST', '', { name: '  Lucía Pérez ', phone: '600 11 22 33' })

    expect(response.status).toBe(201)
    const client = (await response.json()) as Client
    expect(client).toEqual({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      name: 'Lucía Pérez',
      phone: '+34600112233',
      notes: '',
      archived: false,
    })
    expect(await (await request(`/${client.id}`)).json()).toEqual(client)
  })

  it.each([
    [{ ...lucia, name: '  ' }, 'invalid_name'],
    [{ ...lucia, name: undefined }, 'invalid_name'],
    [{ ...lucia, phone: '12345' }, 'invalid_phone'],
    [{ ...lucia, notes: 7 }, 'invalid_request'],
    [null, 'invalid_request'],
  ])('rejects %j and stores nothing', async (body, error) => {
    const response = await send('POST', '', body)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error })
    expect(await names()).toEqual([])
  })

  it('refuses a body that is not declared as JSON', async () => {
    expect((await send('POST', '', lucia, 'text/plain')).status).toBe(415)
    expect(await names()).toEqual([])
  })

  it('edits a client, keeping its id', async () => {
    const { id } = await create()

    const response = await send('PUT', `/${id}`, { name: 'Lucía P.', phone: '700 000 000' })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      id,
      name: 'Lucía P.',
      phone: '+34700000000',
      notes: '',
      archived: false,
    })
    expect(await names()).toEqual(['Lucía P.'])
  })

  it('searches by name and by phone, in alphabetical order', async () => {
    await create({ name: 'Zoe', phone: '611111111' })
    await create({ name: 'Álvaro', phone: '622222222' })
    await create()

    expect(await names()).toEqual(['Álvaro', 'Lucía Pérez', 'Zoe'])
    expect(await names('?q=lucia')).toEqual(['Lucía Pérez'])
    expect(await names('?q=622%2022')).toEqual(['Álvaro'])
  })

  it('warns about a phone already in use and saves only when confirmed', async () => {
    const first = await create()

    const warned = await send('POST', '', { name: 'Marta', phone: '+34600112233' })

    expect(warned.status).toBe(409)
    expect(await warned.json()).toEqual({ error: 'duplicate_phone', matches: [first] })
    expect(await names()).toEqual(['Lucía Pérez'])

    const confirmed = await send('POST', '', {
      name: 'Marta',
      phone: '+34600112233',
      allowDuplicate: true,
    })
    expect(confirmed.status).toBe(201)
    expect(await names()).toEqual(['Lucía Pérez', 'Marta'])
  })

  it('warns when an edit takes the phone of another client, not when it keeps its own', async () => {
    await create()
    const marta = await create({ name: 'Marta', phone: '622222222' })

    const taken = await send('PUT', `/${marta.id}`, { name: 'Marta', phone: lucia.phone })
    expect(taken.status).toBe(409)
    expect((await (await request(`/${marta.id}`)).json()) as Client).toEqual(marta)

    await send('PUT', `/${marta.id}`, {
      name: 'Marta',
      phone: lucia.phone,
      allowDuplicate: true,
    })
    // Already shared and unchanged: nothing new to warn about.
    const renamed = await send('PUT', `/${marta.id}`, { name: 'Marta R.', phone: lucia.phone })
    expect(renamed.status).toBe(200)
  })

  it('archives without deleting, still warns about its phone, and recovers', async () => {
    const client = await create()

    const archived = await send('PUT', `/${client.id}/archived`, { archived: true })

    expect(await archived.json()).toEqual({ ...client, archived: true })
    expect(await names()).toEqual([])
    expect(await (await request(`/${client.id}`)).json()).toEqual({ ...client, archived: true })
    expect((await send('POST', '', lucia)).status).toBe(409)

    await send('PUT', `/${client.id}/archived`, { archived: false })
    expect(await names()).toEqual(['Lucía Pérez'])
  })

  it('answers 404 for an unknown client', async () => {
    expect((await request('/nobody')).status).toBe(404)
    expect((await send('PUT', '/nobody', lucia)).status).toBe(404)
    expect((await send('PUT', '/nobody/archived', { archived: true })).status).toBe(404)
  })

  it('denies anonymous access', async () => {
    await create()

    const response = await request('', undefined, { ...env, APP_ENV: 'production' })

    expect(response.status).not.toBe(200)
    expect(await response.text()).not.toContain('Lucía')
  })
})
