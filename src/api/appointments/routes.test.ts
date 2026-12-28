import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import type { Appointment } from '../../shared/appointments'
import { app } from '../app'
import type { ApiEnv } from '../access'

const booking = () => ({
  id: crypto.randomUUID(),
  clientId: 'client-1',
  date: '2027-01-04',
  time: '17:00',
})

// Runs against the local D1 emulation.
describe('appointments', () => {
  let platform: PlatformProxy<ApiEnv>
  let env: ApiEnv

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
    env = { ...platform.env, APP_ENV: 'local' }
    for (const name of ['0001_images', '0002_clients', '0003_projects', '0004_appointments']) {
      const sql = await readFile(`migrations/${name}.sql`, 'utf8')
      for (const statement of sql.replace(/^--.*$/gm, '').split(';')) {
        if (statement.trim()) await env.DB.prepare(statement).run()
      }
    }
  }, 30_000)

  beforeEach(async () => {
    for (const table of ['appointments', 'projects', 'clients']) {
      await env.DB.prepare(`DELETE FROM ${table}`).run()
    }
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('client-1', 'Lucía', '+34600112233', '')",
    ).run()
    await env.DB.prepare(
      "INSERT INTO projects (id, client_id, description, created_at) VALUES ('project-1', 'client-1', 'Golondrina', '')",
    ).run()
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const post = (body: unknown, type = 'application/json') =>
    app.request(
      'http://localhost/api/appointments',
      { method: 'POST', headers: { 'Content-Type': type }, body: JSON.stringify(body) },
      env,
    )

  const count = async (table: 'appointments' | 'projects') =>
    (await env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first<{ total: number }>())!
      .total

  it('books a session of a tattoo, without duration or price', async () => {
    const response = await post({ ...booking(), clientId: undefined, projectId: 'project-1' })

    expect(response.status).toBe(201)
    const saved = (await response.json()) as Appointment
    expect(saved).toEqual({
      id: expect.any(String),
      projectId: 'project-1',
      coverImageId: null,
      clientId: 'client-1',
      clientName: 'Lucía',
      projectDescription: 'Golondrina',
      startsAt: '2027-01-04T16:00:00.000Z',
      priceCents: null,
      status: 'pending',
    })
    const read = await app.request(`http://localhost/api/appointments/${saved.id}`, {}, env)
    expect(await read.json()).toEqual(saved)
    expect(await count('projects')).toBe(1)
  })

  it('creates a blank tattoo for a booking without one, with its description if given', async () => {
    const blank = (await (await post(booking())).json()) as Appointment
    const named = (await (
      await post({ ...booking(), time: '19:00', description: ' Rosa ' })
    ).json()) as Appointment

    expect(blank).toMatchObject({ clientId: 'client-1', projectDescription: '' })
    expect(named.projectDescription).toBe('Rosa')
    expect(await count('projects')).toBe(3)
  })

  it('keeps the price and status sent', async () => {
    const response = await post({ ...booking(), priceCents: 8050, status: 'confirmed' })

    expect(await response.json()).toMatchObject({ priceCents: 8050, status: 'confirmed' })
  })

  it.each([
    ['a negative price', { priceCents: -1 }],
    ['a fraction of a cent', { priceCents: 10.5 }],
    ['a price as text', { priceCents: '100' }],
    ['an unknown status', { status: 'done' }],
    ['an impossible date', { date: '2027-02-30' }],
    ['no time', { time: undefined }],
    ['an id that is not a UUID', { id: 'mine' }],
    ['neither client nor tattoo', { clientId: undefined }],
    ['both client and tattoo', { projectId: 'project-1' }],
  ])('rejects %s', async (_, change) => {
    const response = await post({ ...booking(), ...change })

    expect(response.status).toBe(400)
    expect(await count('appointments')).toBe(0)
    expect(await count('projects')).toBe(1)
  })

  it('answers not found for an unknown client, tattoo or appointment', async () => {
    expect((await post({ ...booking(), clientId: 'nobody' })).status).toBe(404)
    expect((await post({ ...booking(), clientId: undefined, projectId: 'none' })).status).toBe(404)
    const read = await app.request('http://localhost/api/appointments/none', {}, env)
    expect(read.status).toBe(404)
  })

  it('accepts only JSON', async () => {
    expect((await post(booking(), 'text/plain')).status).toBe(415)
  })

  it('creates one appointment when the same booking is sent again, or twice at once', async () => {
    const first = booking()
    const together = await Promise.all([post(first), post(first)])
    const again = await post(first)

    expect([...together, again].every((response) => response.ok)).toBe(true)
    expect(again.status).toBe(200)
    expect(await count('appointments')).toBe(1)
    expect(await count('projects')).toBe(2)
  })

  it.each([
    ['day', { date: '2027-02-08' }],
    ['price', { priceCents: 9000 }],
    ['status', { status: 'confirmed' }],
    ['tattoo idea', { description: 'Rosa' }],
    ['tattoo', { clientId: undefined, projectId: 'project-1' }],
  ])('does not report as saved a resend with another %s', async (_, change) => {
    const first = booking()
    const saved = await (await post(first)).json()

    const changed = await post({ ...first, ...change })

    expect(changed.status).toBe(409)
    expect(await changed.json()).toEqual({ error: 'already_saved', appointment: saved })
    expect(await count('appointments')).toBe(1)
    expect(await count('projects')).toBe(2)
  })

  it('warns about an active appointment at the same start, and saves if confirmed', async () => {
    const first = (await (await post(booking())).json()) as Appointment
    const second = booking()

    const warned = await post(second)
    expect(warned.status).toBe(409)
    expect(await warned.json()).toEqual({ error: 'same_start', matches: [first] })
    expect(await count('appointments')).toBe(1)
    expect(await count('projects')).toBe(2)

    expect((await post({ ...second, allowSameStart: true })).status).toBe(201)
    expect(await count('appointments')).toBe(2)
  })

  it('does not warn about a cancelled appointment or another start', async () => {
    await post({ ...booking(), status: 'cancelled' })

    expect((await post(booking())).status).toBe(201)
    expect((await post({ ...booking(), time: '18:00' })).status).toBe(201)
  })

  const list = (query: string) => app.request(`http://localhost/api/appointments?${query}`, {}, env)

  const listed = async (query: string) => (await (await list(query)).json()) as Appointment[]

  it('lists the appointments of those studio days in order, cancelled ones too', async () => {
    const book = (date: string, time: string, status = 'pending') =>
      post({ ...booking(), date, time, status })
    await book('2027-03-29', '00:00')
    await book('2027-03-28', '23:30')
    await book('2027-03-28', '00:00', 'cancelled')
    await book('2027-03-27', '23:30')

    const found = await listed('from=2027-03-28&to=2027-03-28')

    expect(found.map((item) => [item.startsAt, item.status])).toEqual([
      ['2027-03-27T23:00:00.000Z', 'cancelled'],
      ['2027-03-28T21:30:00.000Z', 'pending'],
    ])
  })

  it('identifies each listed appointment with the image of its tattoo', async () => {
    await post(booking())
    expect((await listed('from=2027-01-04&to=2027-01-04'))[0]!.coverImageId).toBeNull()
  })

  it.each([
    '',
    'from=2027-01-04',
    'from=2027-02-30&to=2027-03-01',
    'from=2027-01-05&to=2027-01-04',
  ])('rejects the range "%s"', async (query) => {
    expect((await list(query)).status).toBe(400)
  })
})
