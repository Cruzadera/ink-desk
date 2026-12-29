import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import { app } from '../../api/app'
import type { ApiEnv } from '../../api/access'
import type { Appointment } from '../../shared/appointments'
import { loadExisting, saveEntries } from './api'
import { accepted, linkClient, readDrafts, review, type Draft, type State } from './plan'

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
      '0006_multi_session',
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

    expect(results.map((result) => result.outcome)).toEqual(Array(5).fill('saved'))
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
        name: 'Iker Demo',
        phone: '',
        description: 'Tatuaje de ancla, falta el teléfono',
        ...pending,
        startsAt: '2027-01-20T17:00:00.000Z',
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
    expect([await count('clients'), await count('projects')]).toEqual([4, 4])
  })

  it('lists what cannot be imported, with the reason', async () => {
    const states = await preview(await readDrafts(await example()))

    expect(states.slice(4)).toEqual([
      { kind: 'ready', sameStart: [], sharedPhone: [] },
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

  it('wants a name, and a phone only if valid when there is one', async () => {
    const [iker] = await only('Iker Demo')

    const states = await preview([
      { ...iker!, name: ' ' },
      { ...iker!, phone: '12345' },
    ])

    expect(states).toEqual([
      { kind: 'incomplete', missing: ['name'] },
      { kind: 'incomplete', missing: ['phone'] },
    ])
  })

  it('takes a phone typed in the preview', async () => {
    const [iker] = await only('Iker Demo')

    await importAll([{ ...iker!, phone: '655 66 77 88' }])

    expect(await appointments()).toMatchObject([{ name: 'Iker Demo', phone: '+34655667788' }])
  })

  const insertClient = (id: string, name: string, phone = '', archived = 0) =>
    env.DB.prepare(
      "INSERT INTO clients (id, name, phone, archived, created_at) VALUES (?, ?, ?, ?, '')",
    )
      .bind(id, name, phone, archived)
      .run()

  /** Entries of the same person, without a phone, on different days. */
  async function noPhone(...names: string[]) {
    const [iker] = await only('Iker Demo')
    return names.map((name, index) => ({
      ...iker!,
      id: crypto.randomUUID(),
      name,
      date: `2027-02-0${index + 1}`,
    }))
  }

  it('gives one client to several entries with the same name and no phone', async () => {
    const drafts = await noPhone('Iker Demo', 'iker demo')

    const states = await preview(drafts)
    await saveEntries(accepted(drafts, states, {}))

    expect(states).toMatchObject([
      { namesake: { kind: 'file', name: 'Iker Demo' } },
      { namesake: { kind: 'file', name: 'iker demo' } },
    ])
    expect([await count('clients'), await count('appointments')]).toEqual([1, 2])
  })

  it.each([
    ['+34600112233', 0],
    ['', 0],
    ['+34600112233', 1],
  ])(
    'joins an entry without a phone to the client of that name (phone "%s", archived %i)',
    async (phone, archived) => {
      await insertClient('c', 'Íker Demo', phone, archived)
      const drafts = await noPhone('iker demo')

      const states = await preview(drafts)
      await saveEntries(accepted(drafts, states, {}))

      expect(states).toEqual([
        {
          kind: 'ready',
          sameStart: [],
          sharedPhone: [],
          namesake: { kind: 'existing', name: 'Íker Demo', phone },
        },
      ])
      expect([await count('clients'), await count('appointments')]).toEqual([1, 1])
    },
  )

  it('does not take a missing phone as a shared one', async () => {
    await insertClient('c', 'Vera')

    const states = await preview(await noPhone('Iker Demo', 'Nora'))

    expect(states).toEqual([
      { kind: 'ready', sameStart: [], sharedPhone: [] },
      { kind: 'ready', sameStart: [], sharedPhone: [] },
    ])
  })

  it('warns in the preview about the phone of an archived client', async () => {
    await insertClient('c', 'Vera', '+34622334455', 1)

    expect(await preview(await only('Nora Ejemplo'))).toMatchObject([{ sharedPhone: ['Vera'] }])
  })

  it('leaves unticked a name several clients have, and creates one more if ticked', async () => {
    await insertClient('a', 'Iker Demo')
    await insertClient('b', 'Iker Demo', '+34600112233')
    const drafts = await noPhone('Iker Demo', 'Iker Demo')

    const states = await preview(drafts)
    expect(states).toMatchObject([
      { namesake: { kind: 'several' } },
      { namesake: { kind: 'several' } },
    ])
    expect(accepted(drafts, states, {})).toEqual([])
    const refused = await saveEntries([
      { draft: drafts[0]!, allowSameStart: false, allowSharedPhone: false, allowSharedName: false },
    ])
    expect(refused[0]!.outcome).toBe('shared-name')
    expect([await count('clients'), await count('appointments')]).toEqual([2, 0])

    const ticks = { [drafts[0]!.id]: true, [drafts[1]!.id]: true }
    await saveEntries(accepted(drafts, states, ticks))
    expect([await count('clients'), await count('appointments')]).toEqual([3, 2])
  })

  it('joins an entry without a phone to the one of the file that has it, in any order', async () => {
    const [plain, other] = await noPhone('Iker Demo', 'Iker Demo')
    const drafts = [plain!, { ...other!, phone: '655667788' }]

    await importAll(drafts)

    expect([await count('clients'), await count('appointments')]).toEqual([1, 2])
    expect(await appointments()).toMatchObject([{ phone: '+34655667788' }, {}])
  })

  it('counts the clients the file would create for a name', async () => {
    const [plain, one, two] = await noPhone('Iker Demo', 'Iker Demo', 'Iker Demo')

    const states = await preview([
      plain!,
      { ...one!, phone: '655667788' },
      { ...two!, phone: '633445566' },
    ])

    expect(states[0]).toMatchObject({ namesake: { kind: 'several' } })
  })

  it('adds nothing when entries without a phone are imported again', async () => {
    const drafts = await noPhone('Iker Demo', 'Iker Demo')
    await importAll(drafts)

    expect(await preview(drafts)).toEqual([{ kind: 'imported' }, { kind: 'imported' }])
    await saveEntries(
      drafts.map((draft) => ({
        draft,
        allowSameStart: true,
        allowSharedPhone: true,
        allowSharedName: true,
      })),
    )
    expect([await count('clients'), await count('appointments')]).toEqual([1, 2])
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
        .filter((draft) => draft.tattoo && !draft.skipped)
        .map((draft) => ({
          draft,
          allowSameStart: true,
          allowSharedPhone: true,
          allowSharedName: true,
        })),
    )

    expect(results.map((result) => result.outcome)).toEqual(Array(5).fill('already'))
    expect([await count('appointments'), await count('clients'), await count('projects')]).toEqual([
      5, 4, 4,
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

  describe('entries that would share a tattoo', () => {
    /** Lucía's swallow, noted on two days. */
    async function swallows(change: Partial<Draft> = {}) {
      const [first] = await only('Lucía Ficticia')
      return [
        first!,
        { ...first!, id: crypto.randomUUID(), date: '2027-02-01', ...change },
      ] as Draft[]
    }

    const tattoos = () =>
      rows(`SELECT p.multi_session AS multi, COUNT(a.id) AS appointments FROM projects p
        LEFT JOIN appointments a ON a.project_id = p.id GROUP BY p.id ORDER BY appointments`)

    const stored = async (multi: number, status?: string) => {
      await env.DB.prepare(
        "INSERT INTO clients (id, name, phone, created_at) VALUES ('c', 'Lucía Ficticia', '+34600112233', '')",
      ).run()
      await env.DB.prepare(
        `INSERT INTO projects (id, client_id, description, multi_session, created_at)
         VALUES ('p', 'c', 'Tatuaje de golondrina en el antebrazo', ?, '')`,
      )
        .bind(multi)
        .run()
      if (!status) return
      await env.DB.prepare(
        `INSERT INTO appointments (id, project_id, starts_at, status, created_at)
         VALUES ('old', 'p', '2026-12-01T10:00:00.000Z', ?, '')`,
      )
        .bind(status)
        .run()
    }

    /** Saves the preview as it is, keeping them together or apart. */
    async function importChoosing(drafts: Draft[], apart: boolean) {
      const states = await preview(drafts)
      const separate = Object.fromEntries(
        states.flatMap((state) =>
          state.kind === 'ready' && state.sharedTattoo ? [[state.sharedTattoo.key, apart]] : [],
        ),
      )
      return saveEntries(accepted(drafts, states, {}, separate))
    }

    it('are told apart from the rest of the preview', async () => {
      const [first, second] = await swallows({ name: 'lucia ficticia', phone: '' })
      const other = { ...first!, id: crypto.randomUUID(), date: '2027-03-01', description: 'Rosa' }

      const states = await preview([first!, second!, other])

      const sharedTattoo = { key: expect.any(String), stored: false }
      expect(states).toMatchObject([{ sharedTattoo }, { sharedTattoo }, { kind: 'ready' }])
      expect(states[2]).not.toHaveProperty('sharedTattoo')
      const [one, two] = states as Extract<State, { kind: 'ready' }>[]
      expect(one!.sharedTattoo!.key).toBe(two!.sharedTattoo!.key)
    })

    it('are not those of two clients with the same description', async () => {
      const states = await preview(await swallows({ name: 'Vera', phone: '633445566' }))

      for (const state of states) expect(state).not.toHaveProperty('sharedTattoo')
    })

    it('include one of a stored tattoo with an appointment, unless it is cancelled', async () => {
      await stored(0, 'pending')
      const drafts = (await swallows()).slice(0, 1)

      expect((await preview(drafts))[0]).toMatchObject({ sharedTattoo: { stored: true } })

      await env.DB.prepare("UPDATE appointments SET status = 'cancelled'").run()
      expect((await preview(drafts))[0]).not.toHaveProperty('sharedTattoo')
    })

    it('are saved as sessions of one tattoo unless chosen otherwise', async () => {
      await importAll(await swallows())

      expect(await tattoos()).toEqual([{ multi: 1, appointments: 2 }])
    })

    it('are saved as separate one-session tattoos when chosen', async () => {
      const results = await importChoosing(await swallows(), true)

      expect(results.map((result) => result.outcome)).toEqual(['saved', 'saved'])
      expect(await tattoos()).toEqual([
        { multi: 0, appointments: 1 },
        { multi: 0, appointments: 1 },
      ])
    })

    it('make the tattoo one of several sessions even if only one is ticked', async () => {
      const drafts = await swallows()

      await saveEntries(accepted(drafts, await preview(drafts), { [drafts[1]!.id]: false }))

      expect(await tattoos()).toEqual([{ multi: 1, appointments: 1 }])
    })

    it('join the stored tattoo as sessions, which becomes one of several', async () => {
      await stored(0, 'completed')

      await importChoosing(await only('Lucía Ficticia'), false)

      expect(await tattoos()).toEqual([{ multi: 1, appointments: 3 }])
    })

    it('leave the stored tattoo as it was when kept apart', async () => {
      await stored(0, 'completed')

      await importChoosing(await swallows(), true)

      expect(await tattoos()).toEqual([
        { multi: 0, appointments: 1 },
        { multi: 0, appointments: 1 },
        { multi: 0, appointments: 1 },
      ])
    })

    it('include one linked to the client of a stored tattoo with an appointment', async () => {
      await stored(0, 'pending')
      const [first] = (await swallows()).slice(0, 1)
      const other = { ...first!, name: 'Lu', phone: '' }

      const drafts = linkClient([other], other.id, 'c')

      expect((await preview(drafts))[0]).toMatchObject({ sharedTattoo: { stored: true } })
      await saveEntries(accepted(drafts, await preview(drafts), { [other.id]: true }))
      expect(await tattoos()).toEqual([{ multi: 1, appointments: 2 }])
    })

    it('book a stored tattoo without appointments as it is, when there is only one', async () => {
      await stored(0)

      await importAll((await swallows()).slice(0, 1))

      expect(await tattoos()).toEqual([{ multi: 0, appointments: 1 }])
    })
  })

  it('lists an appointment with the same start instead of saving it', async () => {
    await importAll(await only('Nora Ejemplo'))
    const [nora] = await only('Nora Ejemplo')
    const other = { ...nora!, id: crypto.randomUUID(), name: 'Vera', phone: '633445566' }

    const states = await preview([other])
    expect(states).toEqual([{ kind: 'ready', sameStart: ['Nora Ejemplo'], sharedPhone: [] }])
    expect(accepted([other], states, {})).toEqual([])

    const refused = await saveEntries([
      { draft: other, allowSameStart: false, allowSharedPhone: false, allowSharedName: false },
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
    expect(states).toEqual([
      {
        kind: 'ready',
        sameStart: [],
        sharedPhone: ['Vera'],
        matches: [{ id: 'c', name: 'Vera', phone: '+34622334455' }],
      },
    ])
    const refused = await saveEntries([
      { draft: drafts[0]!, allowSameStart: false, allowSharedPhone: false, allowSharedName: false },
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

  const calendar = (...titles: string[]) =>
    readDrafts(
      [
        'BEGIN:VCALENDAR',
        ...titles.flatMap((title, index) => [
          'BEGIN:VEVENT',
          `UID:link-${index}`,
          `DTSTART:2027020${index + 1}T100000Z`,
          `SUMMARY:${title}`,
          'END:VEVENT',
        ]),
        'END:VCALENDAR',
      ].join('\r\n'),
    )

  const booked = () =>
    rows(`SELECT c.id FROM appointments a JOIN projects p ON p.id = a.project_id
      JOIN clients c ON c.id = p.client_id ORDER BY a.starts_at`)

  const angel = { id: 'angel', name: 'Ángel Pérez Salas', phone: '+34699000111' }

  it('offers the clients whose name holds the whole name of the entry', async () => {
    await insertClient(angel.id, angel.name, angel.phone)
    await insertClient('angela', 'Angela Ruiz')
    const drafts = await calendar('tattoo angel')

    const states = await preview(drafts)

    expect(states).toEqual([{ kind: 'ready', sameStart: [], sharedPhone: [], matches: [angel] }])
    expect(accepted(drafts, states, {})).toEqual([])
  })

  it('saves under the chosen client every entry of that name', async () => {
    await insertClient(angel.id, angel.name, angel.phone)
    const drafts = await calendar('tattoo angel', 'Angel tattoo', 'tattoo bea')

    const linked = linkClient(drafts, drafts[0]!.id, angel.id)

    expect(linked.map((draft) => draft.link)).toEqual([angel.id, angel.id, undefined])
    await importAll(linked.slice(0, 2))
    expect(await booked()).toEqual([{ id: angel.id }, { id: angel.id }])
    expect(await count('clients')).toBe(1)
  })

  it('creates a new client when the entry is ticked without linking it', async () => {
    await insertClient(angel.id, angel.name, angel.phone)
    const drafts = await calendar('tattoo angel')

    await saveEntries(accepted(drafts, await preview(drafts), { [drafts[0]!.id]: true }))

    expect(await rows('SELECT name FROM clients ORDER BY name')).toEqual([
      { name: 'angel' },
      { name: angel.name },
    ])
  })

  it('offers the client that has the phone of the entry, and links without creating one', async () => {
    await insertClient(angel.id, angel.name, angel.phone)
    const drafts = await calendar('tattoo Lito 699 000 111')

    expect(await preview(drafts)).toMatchObject([{ sharedPhone: [angel.name], matches: [angel] }])
    const linked = linkClient(drafts, drafts[0]!.id, angel.id)
    expect((await preview(linked))[0]).toMatchObject({ sharedPhone: [] })
    await importAll(linked)
    expect(await booked()).toEqual([{ id: angel.id }])
    expect(await count('clients')).toBe(1)
  })

  it('offers each of the clients that have the same name', async () => {
    await insertClient('one', 'Angel')
    await insertClient('two', 'Angel')
    const drafts = await calendar('tattoo angel')

    const [state] = await preview(drafts)

    expect(state).toMatchObject({ matches: [{ id: 'one' }, { id: 'two' }] })
    await importAll(linkClient(drafts, drafts[0]!.id, 'two'))
    expect(await booked()).toEqual([{ id: 'two' }])
  })

  it('offers nothing when the entry already joins the client of its exact name', async () => {
    await insertClient('exact', 'Angel')
    await insertClient(angel.id, angel.name, angel.phone)

    const [state] = await preview(await calendar('tattoo angel'))

    expect(state).toMatchObject({ namesake: { kind: 'existing' } })
    expect(state).not.toHaveProperty('matches.0')
  })
})
