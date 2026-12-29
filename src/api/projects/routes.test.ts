import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import { VARIANTS } from '../../shared/images'
import type { Project } from '../../shared/projects'
import { app } from '../app'
import type { ApiEnv } from '../access'

const CLIENT = 'client-1'
const FIRST_IMAGE = '11111111-1111-4111-8111-111111111111'
const SECOND_IMAGE = '22222222-2222-4222-8222-222222222222'
const jpeg = (size: number) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff])
  return bytes
}
const files = { original: jpeg(64), view: jpeg(32), thumbnail: jpeg(16) }
const empty = { description: '', bodyArea: '', size: '', style: '', notes: '' }

// Runs against the local R2 and D1 emulation.
describe('tattoo projects', () => {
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
    for (const table of ['project_images', 'projects', 'images', 'clients']) {
      await env.DB.prepare(`DELETE FROM ${table}`).run()
    }
    const bucket = env.FILES as unknown as { delete(keys: string[]): Promise<void> }
    await bucket.delete(
      [FIRST_IMAGE, SECOND_IMAGE].flatMap((id) => VARIANTS.map((v) => `images/${id}/${v}`)),
    )
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES (?, 'Lucía', '+34600112233', '')",
    )
      .bind(CLIENT)
      .run()
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const request = (path: string, init?: RequestInit) =>
    app.request(`http://localhost/api${path}`, init, env)

  const send = (method: string, path: string, body: unknown, type = 'application/json') =>
    request(path, { method, headers: { 'Content-Type': type }, body: JSON.stringify(body) })

  const create = async (data: object = {}) =>
    (await (await send('POST', '/projects', { clientId: CLIENT, ...data })).json()) as Project

  const read = async <T>(path: string) => (await (await request(path)).json()) as T

  const imageIds = async (projectId: string) =>
    (await read<{ id: string }[]>(`/projects/${projectId}/images`)).map((image) => image.id)

  const reserve = (id: string, projectId?: string) =>
    send('POST', '/images', {
      id,
      projectId,
      kind: 'sketch',
      format: 'image/jpeg',
      sizes: { original: 64, view: 32, thumbnail: 16 },
    })

  async function attach(id: string, projectId: string) {
    await reserve(id, projectId)
    for (const variant of VARIANTS) {
      await request(`/images/${id}/${variant}`, { method: 'PUT', body: files[variant] })
    }
    await request(`/images/${id}/complete`, { method: 'POST' })
  }

  it('creates a pending project with every detail optional', async () => {
    const response = await send('POST', '/projects', { clientId: CLIENT })

    expect(response.status).toBe(201)
    const project = (await response.json()) as Project
    expect(project).toEqual({
      ...empty,
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      clientId: CLIENT,
      status: 'pending',
      finalImageId: null,
      multiSession: false,
      bookable: true,
    })
    expect(await read(`/projects/${project.id}`)).toEqual(project)
  })

  it('records and edits description, body area, size, style, status and notes', async () => {
    const details = {
      description: 'Peony',
      bodyArea: 'Forearm',
      size: '12 cm',
      style: 'Fine line',
      notes: 'Fictitious',
    }
    const { id } = await create(details)

    const response = await send('PUT', `/projects/${id}`, {
      ...details,
      size: ' 15 cm ',
      status: 'archived',
    })

    expect(response.status).toBe(200)
    expect(await read(`/projects/${id}`)).toMatchObject({
      ...details,
      size: '15 cm',
      status: 'archived',
    })
  })

  it('lists only the projects of the requested client', async () => {
    const first = await create({ description: 'First' })
    const second = await create({ description: 'Second' })

    const listed = await read<Project[]>(`/projects?clientId=${CLIENT}`)

    expect(listed.map((project) => project.id).sort()).toEqual([first.id, second.id].sort())
    expect(await read('/projects?clientId=other')).toEqual([])
  })

  it.each([
    [{}, 400, 'invalid_request'],
    [{ clientId: 'nobody' }, 404, 'not_found'],
    [{ clientId: CLIENT, status: 'lost' }, 400, 'invalid_request'],
    [{ clientId: CLIENT, notes: 7 }, 400, 'invalid_request'],
  ])('rejects %j and stores nothing', async (body, status, error) => {
    const response = await send('POST', '/projects', body)

    expect(response.status).toBe(status)
    expect(await response.json()).toEqual({ error })
    expect(await read(`/projects?clientId=${CLIENT}`)).toEqual([])
  })

  it('refuses a body that is not declared as JSON', async () => {
    expect((await send('POST', '/projects', { clientId: CLIENT }, 'text/plain')).status).toBe(415)
  })

  it('does not mix attachments or notes between two projects', async () => {
    const first = await create({ notes: 'first notes' })
    const second = await create({ notes: 'second notes' })

    await attach(FIRST_IMAGE, first.id)
    await attach(SECOND_IMAGE, second.id)

    expect(await imageIds(first.id)).toEqual([FIRST_IMAGE])
    expect(await imageIds(second.id)).toEqual([SECOND_IMAGE])
    expect(await read(`/projects/${first.id}`)).toMatchObject({ notes: 'first notes' })
    expect(await read(`/projects/${second.id}`)).toMatchObject({ notes: 'second notes' })
  })

  it('keeps an image in its project when the upload is repeated or claimed by another', async () => {
    const first = await create()
    const second = await create()

    expect((await reserve(FIRST_IMAGE, first.id)).status).toBe(201)
    expect((await reserve(FIRST_IMAGE, first.id)).status).toBe(200)
    expect((await reserve(FIRST_IMAGE, second.id)).status).toBe(409)
  })

  it('refuses an image for a project that does not exist, without reserving it', async () => {
    expect((await reserve(FIRST_IMAGE, 'nothing')).status).toBe(404)
    expect((await reserve(FIRST_IMAGE)).status).toBe(201)
  })

  it('keeps one final design, chosen among the project images', async () => {
    const first = await create()
    const second = await create()
    await attach(FIRST_IMAGE, first.id)
    await attach(SECOND_IMAGE, second.id)
    const choose = (imageId: string | null) =>
      send('PUT', `/projects/${first.id}/final-image`, { imageId })

    expect((await choose(FIRST_IMAGE)).status).toBe(200)
    expect((await choose(SECOND_IMAGE)).status).toBe(404)
    // Editing the record keeps the choice.
    await send('PUT', `/projects/${first.id}`, { description: 'Edited' })
    expect(await read(`/projects/${first.id}`)).toMatchObject({ finalImageId: FIRST_IMAGE })

    expect((await choose(null)).status).toBe(200)
    expect(await read(`/projects/${first.id}`)).toMatchObject({ finalImageId: null })
  })

  it('shows the final design of a listed tattoo, else its newest image, else none', async () => {
    const { id } = await create()
    const cover = async () =>
      (await read<{ coverImageId: string | null }[]>(`/projects?clientId=${CLIENT}`))[0]!
        .coverImageId

    expect(await cover()).toBeNull()

    await attach(FIRST_IMAGE, id)
    await attach(SECOND_IMAGE, id)
    await env.DB.prepare("UPDATE images SET created_at = '2000-01-01' WHERE id = ?")
      .bind(FIRST_IMAGE)
      .run()
    expect(await cover()).toBe(SECOND_IMAGE)

    await send('PUT', `/projects/${id}/final-image`, { imageId: FIRST_IMAGE })
    expect(await cover()).toBe(FIRST_IMAGE)
  })

  it('leaves an unfinished upload out of the cover', async () => {
    const { id } = await create()
    await reserve(FIRST_IMAGE, id)

    expect(await read(`/projects?clientId=${CLIENT}`)).toMatchObject([{ coverImageId: null }])
  })

  it('lists each client with their tattoo count and the image of the newest one with any', async () => {
    const listed = () => read('/clients')
    expect(await listed()).toMatchObject([{ projectCount: 0, coverImageId: null }])

    const older = await create()
    await create()
    await env.DB.prepare("UPDATE projects SET created_at = '2000-01-01' WHERE id = ?")
      .bind(older.id)
      .run()
    await attach(FIRST_IMAGE, older.id)

    expect(await listed()).toMatchObject([{ projectCount: 2, coverImageId: FIRST_IMAGE }])
  })

  it.each(['/projects/nothing', '/projects/nothing/images'])('answers 404 for %s', async (path) => {
    expect((await request(path)).status).toBe(404)
  })
})
