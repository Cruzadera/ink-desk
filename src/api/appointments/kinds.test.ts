import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import type { Appointment } from '../../shared/appointments'
import type { ListedProject, Project } from '../../shared/projects'
import { app } from '../app'
import type { ApiEnv } from '../access'

const BEFORE = [
  '0001_images',
  '0002_clients',
  '0003_projects',
  '0004_appointments',
  '0005_sessions',
]

async function migrate(env: ApiEnv, names: string[]) {
  for (const name of names) {
    const sql = await readFile(`migrations/${name}.sql`, 'utf8')
    for (const statement of sql.replace(/^--.*$/gm, '').split(';')) {
      if (statement.trim()) await env.DB.prepare(statement).run()
    }
  }
}

const booking = (change: object = {}) => ({
  id: crypto.randomUUID(),
  clientId: 'client-1' as string | undefined,
  date: '2027-01-04',
  time: '17:00',
  ...change,
})

// Runs against the local D1 emulation.
describe('one-session and several-session tattoos', () => {
  let platform: PlatformProxy<ApiEnv>
  let env: ApiEnv

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
    env = { ...platform.env, APP_ENV: 'local' }
    await migrate(env, [...BEFORE, '0006_multi_session'])
  }, 30_000)

  beforeEach(async () => {
    for (const table of ['appointments', 'projects', 'clients']) {
      await env.DB.prepare(`DELETE FROM ${table}`).run()
    }
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('client-1', 'Lucía', '+34600112233', '')",
    ).run()
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const send = (method: string, path: string, body: unknown) =>
    app.request(
      `http://localhost/api${path}`,
      { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
      env,
    )

  const read = async <T>(path: string) =>
    (await (await app.request(`http://localhost/api${path}`, {}, env)).json()) as T

  const book = async (change: object = {}) =>
    (await (await send('POST', '/appointments', booking(change))).json()) as Appointment

  const again = (projectId: string, change: object = {}) =>
    send('POST', '/appointments', booking({ clientId: undefined, projectId, ...change }))

  const put = (saved: Appointment, change: object) =>
    send('PUT', `/appointments/${saved.id}`, {
      version: saved.version,
      date: '2027-01-04',
      time: '17:00',
      priceCents: null,
      status: saved.status,
      notes: '',
      allowSameStart: true,
      ...change,
    })

  const count = async (table: 'appointments' | 'projects') =>
    (await env.DB.prepare(`SELECT id FROM ${table}`).all()).results.length

  const tattoo = (id: string) => read<Project>(`/projects/${id}`)

  it('books a new tattoo as one session unless several are chosen', async () => {
    const one = await book()
    const several = await book({ time: '18:00', multiSession: true })

    expect(one.multiSession).toBe(false)
    expect(several.multiSession).toBe(true)
    expect(await tattoo(one.projectId)).toMatchObject({ multiSession: false, bookable: false })
    expect(await tattoo(several.projectId)).toMatchObject({ multiSession: true, bookable: true })
  })

  it('refuses a kind that is neither', async () => {
    const response = await send('POST', '/appointments', booking({ multiSession: 'yes' }))

    expect(response.status).toBe(400)
    expect(await count('appointments')).toBe(0)
  })

  it('does not take a resent booking of the other kind as the saved one', async () => {
    const first = booking({ multiSession: true })
    await send('POST', '/appointments', first)

    expect((await send('POST', '/appointments', first)).status).toBe(200)
    const changed = await send('POST', '/appointments', { ...first, multiSession: false })

    expect(changed.status).toBe(409)
    expect(await changed.json()).toMatchObject({ error: 'already_saved' })
  })

  // An app left open from before reads any 409 here as saved or changed: this it takes as a failure.
  it('refuses with a status an older app reports as a failure', async () => {
    const first = await book()
    expect((await again(first.projectId)).status).toBe(422)
    const response = await again(first.projectId, { status: 'cancelled', allowSameStart: true })
    const cancelled = (await response.json()) as Appointment
    expect((await put(cancelled, { status: 'pending' })).status).toBe(422)
  })

  it('refuses a second booking of a one-session tattoo, even at the same start', async () => {
    const { projectId } = await book()

    const response = await again(projectId)

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: 'one_session' })
    expect(await count('appointments')).toBe(1)
  })

  it('saves only one of two bookings of a one-session tattoo sent at once', async () => {
    const { id: projectId } = (await (
      await send('POST', '/projects', { clientId: 'client-1' })
    ).json()) as Project

    const responses = await Promise.all([again(projectId), again(projectId, { time: '19:00' })])

    expect(responses.map((response) => response.status).sort()).toEqual([201, 422])
    expect(await count('appointments')).toBe(1)
  })

  it('books a one-session tattoo again once its appointment is cancelled', async () => {
    const saved = await book()
    await put(saved, { status: 'cancelled' })
    expect(await tattoo(saved.projectId)).toMatchObject({ bookable: true })

    expect((await again(saved.projectId)).status).toBe(201)
  })

  it('refuses bringing back a cancelled appointment when another one took its tattoo', async () => {
    const first = await book()
    const cancelled = (await (await put(first, { status: 'cancelled' })).json()) as Appointment
    await again(first.projectId, { time: '19:00' })

    const response = await put(cancelled, { status: 'confirmed' })

    expect(response.status).toBe(422)
    expect(await response.json()).toEqual({ error: 'one_session' })
    expect(await read(`/appointments/${first.id}`)).toMatchObject({ status: 'cancelled' })
  })

  it('still changes the only appointment of a one-session tattoo', async () => {
    const saved = await book()

    const response = await put(saved, { date: '2027-01-05', status: 'confirmed' })

    expect(response.status).toBe(200)
  })

  it('books another session once the tattoo has several, keeping the existing one', async () => {
    const saved = await book()
    const changed = await send('PUT', `/projects/${saved.projectId}`, { multiSession: true })
    expect(await changed.json()).toMatchObject({ multiSession: true, bookable: true })

    expect((await again(saved.projectId, { time: '19:00' })).status).toBe(201)
    expect(await read('/appointments?clientId=client-1')).toHaveLength(2)
  })

  it('keeps the kind when an edit does not say it', async () => {
    const saved = await book({ multiSession: true })

    const response = await send('PUT', `/projects/${saved.projectId}`, { notes: 'Fictitious' })

    expect(await response.json()).toMatchObject({ multiSession: true, notes: 'Fictitious' })
  })

  it('refuses one session for a tattoo with more than one active appointment', async () => {
    const saved = await book({ multiSession: true })
    await again(saved.projectId, { time: '19:00' })

    const response = await send('PUT', `/projects/${saved.projectId}`, {
      multiSession: false,
      notes: 'Not saved',
    })

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual({ error: 'several_sessions' })
    expect(await tattoo(saved.projectId)).toMatchObject({ multiSession: true, notes: '' })
  })

  it('does not count cancelled appointments to make it one session', async () => {
    const saved = await book({ multiSession: true })
    await again(saved.projectId, { time: '19:00' })
    await put(saved, { status: 'cancelled' })

    const response = await send('PUT', `/projects/${saved.projectId}`, { multiSession: false })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ multiSession: false, bookable: false })
  })

  it('numbers the sessions by date, without counting the cancelled ones', async () => {
    const later = await book({ multiSession: true, date: '2027-03-01' })
    expect(later.sessionNumber).toBe(1)
    const { projectId } = later
    const cancelled = (await (await again(projectId, { date: '2027-01-01' })).json()) as Appointment
    const first = (await (await again(projectId, { date: '2027-02-01' })).json()) as Appointment
    await put(cancelled, { date: '2027-01-01', status: 'cancelled' })

    const numbers = async (path: string) =>
      (await read<Appointment[]>(path)).map(({ id, sessionNumber }) => [id, sessionNumber])

    expect(await numbers('/appointments?clientId=client-1')).toEqual([
      [later.id, 2],
      [first.id, 1],
      [cancelled.id, null],
    ])
    expect(await numbers('/appointments?from=2027-03-01&to=2027-03-01')).toEqual([[later.id, 2]])
    expect(await read(`/appointments/${later.id}`)).toMatchObject({ sessionNumber: 2 })
  })

  it('does not number the appointment of a one-session tattoo', async () => {
    expect((await book()).sessionNumber).toBeNull()
  })

  it('creates tattoos of either kind and lists whether they can be booked', async () => {
    await send('POST', '/projects', { clientId: 'client-1', multiSession: true })
    await book()

    const listed = await read<ListedProject[]>('/projects?clientId=client-1')

    expect(listed.map(({ multiSession, bookable }) => ({ multiSession, bookable }))).toEqual(
      expect.arrayContaining([
        { multiSession: true, bookable: true },
        { multiSession: false, bookable: false },
      ]),
    )
    const wrong = await send('POST', '/projects', { clientId: 'client-1', multiSession: 1 })
    expect(wrong.status).toBe(400)
  })
})

describe('the kind of the tattoos stored before', () => {
  let platform: PlatformProxy<ApiEnv>

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
  }, 30_000)

  afterAll(async () => {
    await platform.dispose()
  })

  it('matches their appointments, without counting the cancelled ones', async () => {
    const env = { ...platform.env, APP_ENV: 'local' } as ApiEnv
    await migrate(env, BEFORE)
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('c', 'Lucía', '', '')",
    ).run()
    const tattoos = {
      none: [],
      one: ['pending'],
      two: ['completed', 'pending'],
      'one-and-cancelled': ['cancelled', 'confirmed'],
    }
    for (const [id, statuses] of Object.entries(tattoos)) {
      await env.DB.prepare("INSERT INTO projects (id, client_id, created_at) VALUES (?, 'c', '')")
        .bind(id)
        .run()
      for (const [index, status] of statuses.entries()) {
        await env.DB.prepare(
          `INSERT INTO appointments (id, project_id, starts_at, status, created_at)
           VALUES (?, ?, '2027-01-04T16:00:00.000Z', ?, '')`,
        )
          .bind(`${id}-${index}`, id, status)
          .run()
      }
    }

    await migrate(env, ['0006_multi_session'])

    const { results } = await env.DB.prepare(
      'SELECT id, multi_session AS multi FROM projects ORDER BY id',
    ).all()
    expect(results).toEqual([
      { id: 'none', multi: 0 },
      { id: 'one', multi: 0 },
      { id: 'one-and-cancelled', multi: 0 },
      { id: 'two', multi: 1 },
    ])
  })
})
