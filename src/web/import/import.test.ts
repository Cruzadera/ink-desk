import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import { app } from '../../api/app'
import type { ApiEnv } from '../../api/access'
import type { Appointment } from '../../shared/appointments'
import { loadExisting, saveEntries } from './api'
import { accepted, readDrafts, review, type Draft } from './plan'

const example = () => readFile('docs/examples/calendar.ics', 'utf8')

// The screen's requests go to the real API, on the local D1 emulation.
describe('calendar import', () => {
  let platform: PlatformProxy<ApiEnv>
  let env: ApiEnv

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
    env = { ...platform.env, APP_ENV: 'local' }
    for (const name of [
      '0001_images',
      '0002_clients',
      '0003_projects',
      '0004_appointments',
      '0005_sessions',
    ]) {
      const sql = await readFile(`migrations/${name}.sql`, 'utf8')
      for (const statement of sql.replace(/^--.*$/gm, '').split(';')) {
        if (statement.trim()) await env.DB.prepare(statement).run()
      }
    }
  }, 30_000)

  beforeEach(async () => {
    vi.stubGlobal('fetch', (path: string, init: RequestInit) =>
      app.request(`http://localhost${path}`, init, env),
    )
    for (const table of ['appointments', 'projects', 'clients']) {
      await env.DB.prepare(`DELETE FROM ${table}`).run()
    }
  })

  afterAll(async () => {
    vi.unstubAllGlobals()
    await platform.dispose()
  })

  const rows = async (sql: string) => (await env.DB.prepare(sql).all()).results

  const appointments = () =>
    rows(`SELECT c.name, c.phone, p.description, a.starts_at AS startsAt, a.status,
      a.price_cents AS price FROM appointments a JOIN projects p ON p.id = a.project_id
      JOIN clients c ON c.id = p.client_id ORDER BY a.starts_at, c.name`)

  const count = async (table: 'appointments' | 'projects' | 'clients') =>
    (await rows(`SELECT id FROM ${table}`)).length

  async function preview(drafts: Draft[]) {
    const existing = await loadExisting(drafts)
    if (existing.kind !== 'loaded') throw new Error(existing.kind)
    return review(drafts, existing.value)
  }

  /** Saves what the screen would save with the ticks it starts with. */
  const importAll = async (drafts: Draft[]) =>
    saveEntries(accepted(drafts, await preview(drafts), {}))

  const only = async (...wanted: string[]) =>
    (await readDrafts(await example())).filter((draft) => wanted.includes(draft.name))

  it('imports the complete entries with their clients, tattoos and times', async () => {
    const results = await importAll(await readDrafts(await example()))

    expect(results.map((result) => result.outcome)).toEqual(['saved', 'saved', 'saved', 'saved'])
    const pending = { status: 'pending', price: null }
    const lucia = {
      name: 'Lucía Ficticia',
      phone: '+34600112233',
      description: 'Tatuaje de golondrina en el antebrazo',
    }
    expect(await appointments()).toEqual([
      { ...lucia, ...pending, startsAt: '2027-01-11T16:00:00.000Z' },
      {
        name: 'Marco Prueba',
        phone: '+34611223344',
        description: 'tattoo',
        ...pending,
        startsAt: '2027-01-15T09:30:00.000Z',
      },
      {
        name: 'Nora Ejemplo',
        phone: '+34622334455',
        description: 'Tatuaje de rosa en el hombro, línea fina',
        ...pending,
        startsAt: '2027-03-28T15:00:00.000Z',
      },
      { ...lucia, ...pending, startsAt: '2027-04-05T15:00:00.000Z' },
    ])
    expect([await count('clients'), await count('projects')]).toEqual([3, 3])
  })

  it('lists what cannot be imported, with the reason', async () => {
    const states = await preview(await readDrafts(await example()))

    expect(states.slice(4)).toEqual([
      { kind: 'incomplete', missing: ['phone'] },
      { kind: 'skipped', reason: 'all-day' },
      { kind: 'skipped', reason: 'reservation' },
      { kind: 'ready', sameStart: [], sharedPhone: [] },
    ])
  })

  it('saves an entry that says neither word only once it is ticked', async () => {
    const drafts = await only('Dani Ejemplo')
    const states = await preview(drafts)

    expect(accepted(drafts, states, {})).toEqual([])
    await saveEntries(accepted(drafts, states, { [drafts[0]!.id]: true }))
    expect(await appointments()).toMatchObject([
      { name: 'Dani Ejemplo', description: 'Luna en el tobillo' },
    ])
  })

  it('imports an entry once its missing data is filled in', async () => {
    const [iker] = await only('Iker Demo')

    await importAll([{ ...iker!, phone: '655 66 77 88' }])

    expect(await appointments()).toMatchObject([{ name: 'Iker Demo', phone: '+34655667788' }])
  })

  it('does not duplicate anything when the file is imported again', async () => {
    const drafts = await readDrafts(await example())
    await importAll(drafts)
    // Moved and renamed in InkDesk since then.
    await env.DB.prepare("UPDATE appointments SET starts_at = '2028-05-01T10:00:00.000Z'").run()
    await env.DB.prepare("UPDATE clients SET name = 'Otra' WHERE name = 'Marco Prueba'").run()

    const again = await readDrafts(await example())
    const results = await saveEntries(
      again
        .filter((draft) => draft.tattoo && !draft.skipped && draft.phone)
        .map((draft) => ({ draft, allowSameStart: true, allowSharedPhone: true })),
    )

    expect(results.map((result) => result.outcome)).toEqual([
      'already',
      'already',
      'already',
      'already',
    ])
    expect([await count('appointments'), await count('clients'), await count('projects')]).toEqual([
      4, 3, 3,
    ])
  })

  it('marks in the preview what is already imported', async () => {
    const drafts = await only('Nora Ejemplo')
    await importAll(drafts)

    expect(await preview(drafts)).toEqual([{ kind: 'imported' }])
  })

  it('reuses the client and the tattoo already stored', async () => {
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('c', 'lucia ficticia', '+34600112233', '')",
    ).run()
    await env.DB.prepare(
      "INSERT INTO projects (id, client_id, description, created_at) VALUES ('p', 'c', 'Tatuaje de golondrina en el antebrazo', '')",
    ).run()

    await importAll(await only('Lucía Ficticia'))

    expect([await count('clients'), await count('projects')]).toEqual([1, 1])
    expect(await count('appointments')).toBe(2)
  })

  it('lists an appointment with the same start instead of saving it', async () => {
    await importAll(await only('Nora Ejemplo'))
    const [nora] = await only('Nora Ejemplo')
    const other = { ...nora!, id: crypto.randomUUID(), name: 'Vera', phone: '633445566' }

    const states = await preview([other])
    expect(states).toEqual([{ kind: 'ready', sameStart: ['Nora Ejemplo'], sharedPhone: [] }])
    expect(accepted([other], states, {})).toEqual([])

    const refused = await saveEntries([
      { draft: other, allowSameStart: false, allowSharedPhone: false },
    ])
    expect(refused[0]!.outcome).toBe('same-start')
    expect(await count('appointments')).toBe(1)

    await saveEntries(accepted([other], states, { [other.id]: true }))
    expect(await count('appointments')).toBe(2)
  })

  it('lists two entries of the file that start together', async () => {
    const [nora] = await only('Nora Ejemplo')
    const other = { ...nora!, id: crypto.randomUUID(), name: 'Vera', phone: '633445566' }

    const states = await preview([nora!, other])

    expect(states).toMatchObject([{ sameStart: ['Vera'] }, { sameStart: ['Nora Ejemplo'] }])
  })

  it('asks before using a phone that belongs to someone else', async () => {
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('c', 'Vera', '+34622334455', '')",
    ).run()
    const drafts = await only('Nora Ejemplo')

    const states = await preview(drafts)
    expect(states).toEqual([{ kind: 'ready', sameStart: [], sharedPhone: ['Vera'] }])
    const refused = await saveEntries([
      { draft: drafts[0]!, allowSameStart: false, allowSharedPhone: false },
    ])
    expect(refused[0]!.outcome).toBe('shared-phone')
    expect([await count('clients'), await count('appointments')]).toEqual([1, 0])

    await saveEntries(accepted(drafts, states, { [drafts[0]!.id]: true }))
    expect([await count('clients'), await count('appointments')]).toEqual([2, 1])
  })

  it('stops at the first failure of the server', async () => {
    const drafts = await readDrafts(await example())
    const entries = accepted(drafts, await preview(drafts), {})
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status: 503 })))

    const results = await saveEntries(entries)

    expect(results.map((result) => result.outcome)).toEqual(['error'])
  })

  it('keeps the appointment of the autumn clock change at its studio time', async () => {
    const file = (await example()).replace('20270111T160000Z', '20271101T160000Z')
    const drafts = (await readDrafts(file)).slice(0, 1)

    await importAll(drafts)

    const [saved] = (await rows('SELECT starts_at AS startsAt FROM appointments')) as Pick<
      Appointment,
      'startsAt'
    >[]
    expect(saved!.startsAt).toBe('2027-11-01T16:00:00.000Z')
  })
})
