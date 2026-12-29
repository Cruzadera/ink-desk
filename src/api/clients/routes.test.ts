import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import type { Client } from '../../shared/clients'
import { fileKey, VARIANTS } from '../../shared/images'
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
    // Clients are listed with their tattoos and images, and deleted with their appointments.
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
    await env.DB.prepare('UPDATE projects SET final_image_id = NULL').run()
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

  const names = async (query = '') => {
    const path = !query || query.startsWith('?') ? query : `?q=${encodeURIComponent(query)}`
    return ((await (await request(path)).json()) as Client[]).map((client) => client.name)
  }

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
    [{ ...lucia, phone: '+' }, 'invalid_phone'],
    [{ ...lucia, phone: 600112233 }, 'invalid_phone'],
    [{ ...lucia, notes: 7 }, 'invalid_request'],
    [null, 'invalid_request'],
  ])('rejects %j and stores nothing', async (body, error) => {
    const response = await send('POST', '', body)

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual({ error })
    expect(await names()).toEqual([])
  })

  it.each([{ name: 'Lucía' }, { name: 'Lucía', phone: '' }, { name: 'Lucía', phone: '  ' }])(
    'saves %j without a phone',
    async (body) => {
      const response = await send('POST', '', body)

      expect(response.status).toBe(201)
      expect(await response.json()).toMatchObject({ name: 'Lucía', phone: '' })
      expect(await names('luc')).toEqual(['Lucía'])
    },
  )

  it('never takes a missing phone as a repeated one', async () => {
    await create({ name: 'Ana' })
    const other = await send('POST', '', { name: 'Berta' })
    const marta = await create({ name: 'Marta', phone: '622222222' })
    const cleared = await send('PUT', `/${marta.id}`, { name: 'Marta', phone: '' })

    expect(other.status).toBe(201)
    expect(cleared.status).toBe(200)
    expect(await cleared.json()).toMatchObject({ phone: '' })
  })

  it('takes a phone added later, and still warns when it belongs to another client', async () => {
    await create()
    const { id } = await create({ name: 'Marta' })

    const taken = await send('PUT', `/${id}`, { name: 'Marta', phone: lucia.phone })
    const added = await send('PUT', `/${id}`, { name: 'Marta', phone: '622222222' })

    expect(taken.status).toBe(409)
    expect(await added.json()).toMatchObject({ phone: '+34622222222' })
  })

  it('lists the archived clients too only when asked to', async () => {
    const { id } = await create()
    await send('PUT', `/${id}/archived`, { archived: true })

    expect(await names()).toEqual([])
    expect(await names('?archived=include')).toEqual(['Lucía Pérez'])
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

  describe('deleting', () => {
    const file = new Uint8Array([0xff, 0xd8, 0xff]).buffer

    const sql = (query: string, ...values: unknown[]) =>
      env.DB.prepare(query)
        .bind(...values)
        .run()

    /** An image of a tattoo, with its three stored files. */
    async function addImage(id: string, projectId: string, status = 'ready') {
      await sql(
        `INSERT INTO images VALUES (?, 'reference', 'image/jpeg', 3, 3, 3, ?, '2027-01-04')`,
        id,
        status,
      )
      await sql('INSERT INTO project_images VALUES (?, ?)', id, projectId)
      for (const variant of VARIANTS) await env.FILES.put(fileKey(id, variant), file)
    }

    /** A client with a tattoo, its final design, a session and a photo of it. */
    async function withHistory(name: string, phone: string) {
      const client = await create({ name, phone })
      const project = `project-${client.id}`
      await sql(
        `INSERT INTO projects (id, client_id, created_at) VALUES (?, ?, '')`,
        project,
        client.id,
      )
      await sql(
        `INSERT INTO appointments (id, project_id, starts_at, created_at)
         VALUES (?, ?, '2027-01-04T16:00:00.000Z', '')`,
        `appointment-${client.id}`,
        project,
      )
      const images = [`design-${client.id}`, `photo-${client.id}`]
      await addImage(images[0]!, project)
      await addImage(images[1]!, project)
      await sql(
        'INSERT INTO appointment_images VALUES (?, ?)',
        images[1],
        `appointment-${client.id}`,
      )
      await sql('UPDATE projects SET final_image_id = ? WHERE id = ?', images[0], project)
      return { ...client, project, images }
    }

    const TABLES = [
      'clients',
      'projects',
      'appointments',
      'images',
      'project_images',
      'appointment_images',
    ]

    const rows = () =>
      Promise.all(
        TABLES.map(async (table) => {
          const row = await env.DB.prepare(`SELECT COUNT(*) AS total FROM ${table}`).first<{
            total: number
          }>()
          return row!.total
        }),
      )

    const storedFiles = async (ids: string[]) => {
      const keys = ids.flatMap((id) => VARIANTS.map((variant) => fileKey(id, variant)))
      const found = await Promise.all(keys.map((key) => env.FILES.get(key)))
      return keys.filter((_, index) => found[index])
    }

    const remove = (id: string, bindings = env) => request(`/${id}`, { method: 'DELETE' }, bindings)

    /** A file store that does something else before removing files. */
    const beforeRemoving = (action: () => Promise<unknown>): ApiEnv => ({
      ...env,
      FILES: {
        get: env.FILES.get.bind(env.FILES),
        put: env.FILES.put.bind(env.FILES),
        delete: async (keys) => {
          await action()
          return env.FILES.delete(keys)
        },
      },
    })

    it('says everything that would be removed, unfinished uploads too', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      await addImage('abandoned', client.project, 'pending')

      const response = await request(`/${client.id}/deletion`)

      expect(await response.json()).toEqual({ tattoos: 1, appointments: 1, images: 3 })
      expect((await rows())[0]).toBe(1)
    })

    it('counts nothing for a client that does not exist', async () => {
      expect((await request('/unknown/deletion')).status).toBe(404)
    })

    it.each([
      ['an active', false],
      ['an archived', true],
    ])('removes %s client with everything of theirs', async (_, archived) => {
      const client = await withHistory('Lucía', '600 11 22 33')
      await addImage(`abandoned-${client.id}`, client.project, 'pending')
      await send('PUT', `/${client.id}/archived`, { archived })

      expect((await remove(client.id)).status).toBe(204)

      expect((await request(`/${client.id}`)).status).toBe(404)
      expect(await names()).toEqual([])
      expect(await names('?q=lucia')).toEqual([])
      expect(await rows()).toEqual([0, 0, 0, 0, 0, 0])
      expect(await storedFiles([...client.images, `abandoned-${client.id}`])).toEqual([])
    })

    it('leaves the data and files of other clients', async () => {
      const gone = await withHistory('Lucía', '600 11 22 33')
      const kept = await withHistory('Marta', '600 44 55 66')

      await remove(gone.id)

      expect(await names()).toEqual(['Marta'])
      expect(await rows()).toEqual([1, 1, 1, 2, 2, 1])
      expect(await storedFiles(kept.images)).toHaveLength(6)
    })

    it('removes a client without anything else, and answers the same when repeated', async () => {
      const client = await create()

      expect((await remove(client.id)).status).toBe(204)
      expect((await remove(client.id)).status).toBe(204)
      expect(await rows()).toEqual([0, 0, 0, 0, 0, 0])
    })

    it('keeps the records when a file cannot be removed, so repeating it finishes', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      const failing = beforeRemoving(() => Promise.reject(new Error('R2 is down')))

      expect((await remove(client.id, failing)).status).toBe(503)

      expect(await rows()).toEqual([1, 1, 1, 2, 2, 1])
      // Hidden, so an export does not require files that may be gone.
      const listed = await app.request(
        `http://localhost/api/projects/${client.project}/images`,
        {},
        env,
      )
      expect(await listed.json()).toEqual([])
      expect((await remove(client.id)).status).toBe(204)
      expect(await rows()).toEqual([0, 0, 0, 0, 0, 0])
      expect(await storedFiles(client.images)).toEqual([])
    })

    it('still states the images after a failed deletion', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      const failing = beforeRemoving(() => Promise.reject(new Error('R2 is down')))
      expect((await remove(client.id, failing)).status).toBe(503)

      const response = await request(`/${client.id}/deletion`)

      expect(await response.json()).toEqual({ tattoos: 1, appointments: 1, images: 2 })
    })

    it('does not leave behind an image added while it was deleting', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      let added = false
      const racing = beforeRemoving(async () => {
        if (added) return
        added = true
        await addImage('late', client.project)
      })

      expect((await remove(client.id, racing)).status).toBe(503)
      expect((await remove(client.id)).status).toBe(204)

      expect(await rows()).toEqual([0, 0, 0, 0, 0, 0])
      expect(await storedFiles([...client.images, 'late'])).toEqual([])
    })

    it('removes a file stored while it was deleting', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      const racing: ApiEnv = {
        ...env,
        DB: {
          prepare: (query) => env.DB.prepare(query),
          batch: async (statements) => {
            await env.FILES.put(fileKey(client.images[0]!, 'original'), file)
            return env.DB.batch(statements)
          },
        },
      }

      expect((await remove(client.id, racing)).status).toBe(204)

      expect(await storedFiles(client.images)).toEqual([])
    })

    it('does not keep a file that arrives after its client is deleted', async () => {
      const client = await withHistory('Lucía', '600 11 22 33')
      await addImage('uploading', client.project, 'pending')
      await env.FILES.delete(VARIANTS.map((variant) => fileKey('uploading', variant)))
      // The deletion happens while the file is on its way to the store.
      const racing: ApiEnv = {
        ...env,
        FILES: {
          get: env.FILES.get.bind(env.FILES),
          delete: env.FILES.delete.bind(env.FILES),
          put: async (key, value, options) => {
            await remove(client.id)
            return env.FILES.put(key, value, options)
          },
        },
      }

      const response = await app.request(
        'http://localhost/api/images/uploading/original',
        { method: 'PUT', body: file },
        racing,
      )

      expect(response.status).toBe(404)
      expect(await storedFiles(['uploading'])).toEqual([])
    })
  })
})
