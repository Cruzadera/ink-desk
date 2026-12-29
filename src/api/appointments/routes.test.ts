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
    for (const table of [
      'appointment_images',
      'project_images',
      'images',
      'appointments',
      'projects',
      'clients',
    ]) {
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
      multiSession: false,
      sessionNumber: null,
      startsAt: '2027-01-04T16:00:00.000Z',
      priceCents: null,
      status: 'pending',
      notes: '',
      version: 1,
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

  const put = (id: string, body: unknown, type = 'application/json') =>
    app.request(
      `http://localhost/api/appointments/${id}`,
      { method: 'PUT', headers: { 'Content-Type': type }, body: JSON.stringify(body) },
      env,
    )

  const stored = async (id: string) =>
    (await (
      await app.request(`http://localhost/api/appointments/${id}`, {}, env)
    ).json()) as Appointment

  const booked = async (extra: object = {}) =>
    (await (await post({ ...booking(), ...extra })).json()) as Appointment

  const change = (saved: Appointment, extra: object = {}) => ({
    version: saved.version,
    date: '2027-01-04',
    time: '17:00',
    priceCents: saved.priceCents,
    status: saved.status,
    notes: saved.notes,
    ...extra,
  })

  it('reschedules a session and changes its price', async () => {
    const saved = await booked()

    const response = await put(
      saved.id,
      change(saved, { date: '2027-02-01', time: '10:30', priceCents: 9000 }),
    )

    expect(response.status).toBe(200)
    const after = { startsAt: '2027-02-01T09:30:00.000Z', priceCents: 9000, version: 2 }
    expect(await response.json()).toMatchObject(after)
    expect(await stored(saved.id)).toMatchObject(after)
    expect(await count('appointments')).toBe(1)
  })

  it('warns before rescheduling onto the start of another active session', async () => {
    const other = await booked({ date: '2027-02-01' })
    const saved = await booked()
    const moved = change(saved, { date: '2027-02-01' })

    const warned = await put(saved.id, moved)

    expect(warned.status).toBe(409)
    expect(await warned.json()).toMatchObject({ error: 'same_start', matches: [{ id: other.id }] })
    expect(await stored(saved.id)).toEqual(saved)
    expect((await put(saved.id, { ...moved, allowSameStart: true })).status).toBe(200)
  })

  it('does not warn about its own start, nor when only notes change', async () => {
    const saved = await booked()
    await booked({ allowSameStart: true })

    const response = await put(saved.id, change(saved, { notes: '  Second pass  ' }))

    expect(response.status).toBe(200)
    expect(await stored(saved.id)).toMatchObject({ notes: 'Second pass', version: 2 })
  })

  it('cancels without losing anything, and warns when recovering onto a taken start', async () => {
    const saved = await booked({ priceCents: 8000 })
    await put(saved.id, change(saved, { notes: 'Deposit paid' }))
    const noted = await stored(saved.id)

    await put(saved.id, change(noted, { status: 'cancelled' }))

    const cancelled = await stored(saved.id)
    expect(cancelled).toEqual({ ...noted, status: 'cancelled', version: 3 })
    await booked()
    const recovered = await put(saved.id, change(cancelled, { status: 'confirmed' }))
    expect(await recovered.json()).toMatchObject({ error: 'same_start' })
  })

  it('does not overwrite a change made from another device', async () => {
    const saved = await booked()
    await put(saved.id, change(saved, { notes: 'From the iPad' }))

    const late = await put(saved.id, change(saved, { notes: 'From the iPhone' }))

    expect(late.status).toBe(409)
    expect(await late.json()).toMatchObject({
      error: 'changed',
      appointment: { notes: 'From the iPad', version: 2 },
    })
    expect(await stored(saved.id)).toMatchObject({ notes: 'From the iPad', version: 2 })
  })

  it('lets only one of two changes sent at once be saved', async () => {
    const saved = await booked()

    const responses = await Promise.all(
      ['a', 'b'].map((notes) => put(saved.id, change(saved, { notes }))),
    )

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409])
    expect((await stored(saved.id)).version).toBe(2)
  })

  it('answers a resent change with what it saved', async () => {
    const saved = await booked()
    const request = change(saved, { status: 'completed' })
    await put(saved.id, request)

    const again = await put(saved.id, request)

    expect(again.status).toBe(200)
    expect(await again.json()).toMatchObject({ status: 'completed', version: 2 })
  })

  it('refuses an invalid change and leaves the session as it was', async () => {
    const saved = await booked()

    for (const extra of [
      { version: undefined },
      { time: '25:00' },
      { priceCents: -1 },
      { status: 'lost' },
      { notes: 3 },
    ]) {
      expect((await put(saved.id, change(saved, extra))).status).toBe(400)
    }
    expect((await put(saved.id, change(saved), 'text/plain')).status).toBe(415)
    expect((await put(crypto.randomUUID(), change(saved))).status).toBe(404)
    expect(await stored(saved.id)).toEqual(saved)
  })

  it('lists the history of a client, newest first, cancelled ones too', async () => {
    const first = await booked({ date: '2026-11-02', status: 'cancelled' })
    const second = await booked({ clientId: undefined, projectId: first.projectId })
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('client-2', 'Eva', '+34600000000', '')",
    ).run()
    await booked({ clientId: 'client-2', date: '2027-03-01' })

    const response = await app.request(
      'http://localhost/api/appointments?clientId=client-1',
      {},
      env,
    )

    const history = (await response.json()) as Appointment[]
    expect(history.map(({ id }) => id)).toEqual([second.id, first.id])
  })

  const addPhoto = (id: string, projectId?: string, appointmentId?: string) =>
    app.request(
      'http://localhost/api/images',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          kind: 'reference',
          format: 'image/jpeg',
          sizes: { original: 64, view: 32, thumbnail: 16 },
          projectId,
          appointmentId,
        }),
      },
      env,
    )

  it('links a progress photo to one session of its tattoo', async () => {
    const saved = await booked({ multiSession: true })
    const next = await booked({
      clientId: undefined,
      projectId: saved.projectId,
      date: '2027-02-01',
    })
    const photo = crypto.randomUUID()

    expect((await addPhoto(photo, saved.projectId, saved.id)).status).toBe(201)
    expect((await addPhoto(photo, saved.projectId, saved.id)).status).toBe(200)
    expect((await addPhoto(photo, saved.projectId, next.id)).status).toBe(409)
    await env.DB.prepare("UPDATE images SET status = 'ready'").run()

    const images = await app.request(
      `http://localhost/api/projects/${saved.projectId}/images`,
      {},
      env,
    )
    expect(await images.json()).toMatchObject([{ id: photo, appointmentId: saved.id }])
  })

  it('refuses a photo for a session of another tattoo', async () => {
    const saved = await booked()

    for (const projectId of ['project-1', undefined]) {
      expect((await addPhoto(crypto.randomUUID(), projectId, saved.id)).status).toBe(404)
    }
    const images = await env.DB.prepare('SELECT COUNT(*) AS total FROM images').first()
    expect(images).toEqual({ total: 0 })
  })

  it('does not warn when cancelling or confirming in place', async () => {
    const first = await booked()
    const second = await booked({ date: '2027-02-01' })

    const cancelled = change(second, { status: 'cancelled' })
    expect((await put(second.id, cancelled)).status).toBe(200)
    expect((await put(first.id, change(first, { status: 'confirmed' }))).status).toBe(200)
  })

  describe('deleting', () => {
    const remove = (id: string, query = '?version=1') =>
      app.request(`http://localhost/api/appointments/${id}${query}`, { method: 'DELETE' }, env)

    const read = (path: string) => app.request(`http://localhost/api${path}`, {}, env)

    const stored = async () => {
      const body = { ...booking(), priceCents: 8000, status: 'completed' }
      return (await (await post(body, 'application/json')).json()) as Appointment
    }

    const addPhoto = async (appointment: Appointment) => {
      await env.DB.prepare(
        `INSERT INTO images VALUES ('photo-1', 'reference', 'image/png', 1, 1, 1, 'ready', '2027-01-04')`,
      ).run()
      await env.DB.prepare('INSERT INTO project_images VALUES (?, ?)')
        .bind('photo-1', appointment.projectId)
        .run()
      await env.DB.prepare('INSERT INTO appointment_images VALUES (?, ?)')
        .bind('photo-1', appointment.id)
        .run()
    }

    it('removes it from the agenda, the history and the earnings', async () => {
      const appointment = await stored()

      expect((await remove(appointment.id)).status).toBe(204)

      expect((await read(`/appointments/${appointment.id}`)).status).toBe(404)
      expect(await (await read('/appointments?from=2027-01-04&to=2027-01-04')).json()).toEqual([])
      expect(await (await read('/appointments?clientId=client-1')).json()).toEqual([])
      expect(await (await read('/earnings?period=week&date=2027-01-04')).json()).toMatchObject({
        totalCents: 0,
        completed: 0,
      })
    })

    it('keeps the client, the tattoo and its progress photos', async () => {
      const appointment = await stored()
      await addPhoto(appointment)

      expect((await remove(appointment.id)).status).toBe(204)

      expect((await read('/clients/client-1')).status).toBe(200)
      expect((await read(`/projects/${appointment.projectId}`)).status).toBe(200)
      expect(await (await read(`/projects/${appointment.projectId}/images`)).json()).toMatchObject([
        { id: 'photo-1', appointmentId: null },
      ])
    })

    it('leaves the other sessions and their photos as they were', async () => {
      const appointment = await stored()
      await addPhoto(appointment)
      await env.DB.prepare('UPDATE projects SET multi_session = 1').run()
      const other = (await (
        await post({
          ...booking(),
          clientId: undefined,
          projectId: appointment.projectId,
          time: '19:00',
        })
      ).json()) as Appointment
      await env.DB.prepare(
        `INSERT INTO images VALUES ('photo-2', 'reference', 'image/png', 1, 1, 1, 'ready', '2027-01-05')`,
      ).run()
      await env.DB.prepare('INSERT INTO project_images VALUES (?, ?)')
        .bind('photo-2', other.projectId)
        .run()
      await env.DB.prepare('INSERT INTO appointment_images VALUES (?, ?)')
        .bind('photo-2', other.id)
        .run()

      expect((await remove(appointment.id)).status).toBe(204)

      expect((await read(`/appointments/${other.id}`)).status).toBe(200)
      expect(await (await read(`/projects/${appointment.projectId}/images`)).json()).toMatchObject([
        { id: 'photo-2', appointmentId: other.id },
        { id: 'photo-1', appointmentId: null },
      ])
    })

    it('refuses one changed since it was opened, keeping it and its photos', async () => {
      const appointment = await stored()
      await addPhoto(appointment)
      await env.DB.prepare('UPDATE appointments SET version = 2').run()

      const response = await remove(appointment.id)

      expect(response.status).toBe(409)
      expect(await response.json()).toMatchObject({
        error: 'changed',
        appointment: { id: appointment.id, version: 2 },
      })
      expect(await (await read(`/projects/${appointment.projectId}/images`)).json()).toMatchObject([
        { appointmentId: appointment.id },
      ])
    })

    it('answers the same when the request is repeated', async () => {
      const appointment = await stored()
      await remove(appointment.id)

      expect((await remove(appointment.id)).status).toBe(204)
    })

    it.each(['', '?version=', '?version=one'])(
      'deletes nothing without the version it was opened with (%s)',
      async (query) => {
        const appointment = await stored()

        expect((await remove(appointment.id, query)).status).toBe(400)
        expect(await count('appointments')).toBe(1)
      },
    )

    it('answers that a change lost to a deletion found nothing', async () => {
      const appointment = await stored()
      // The deletion arrives between reading the appointment and updating it.
      const DB: ApiEnv['DB'] = {
        batch: (statements) => env.DB.batch(statements),
        prepare: (sql) => {
          const statement = env.DB.prepare(sql)
          if (!sql.startsWith('UPDATE appointments')) return statement
          return {
            ...statement,
            bind: (...values) => {
              const bound = statement.bind(...values)
              return {
                ...bound,
                run: async () => {
                  await remove(appointment.id)
                  return bound.run()
                },
              }
            },
          }
        },
      }

      const response = await app.request(
        `http://localhost/api/appointments/${appointment.id}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            version: 1,
            date: '2027-01-04',
            time: '17:00',
            priceCents: 8000,
            status: 'completed',
            notes: 'Typed meanwhile',
          }),
        },
        { ...env, DB },
      )

      expect(response.status).toBe(404)
    })
  })
})
