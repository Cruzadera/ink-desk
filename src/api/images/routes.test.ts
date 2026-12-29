import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import { MAX_BYTES, MAX_TOTAL_BYTES, VARIANTS, type NewImage } from '../../shared/images'
import { app } from '../app'
import type { ApiEnv } from '../access'

const ID = '11111111-1111-4111-8111-111111111111'
const jpeg = (size: number) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff])
  return bytes
}
const files = { original: jpeg(64), view: jpeg(32), thumbnail: jpeg(16) }
const image: NewImage = {
  id: ID,
  kind: 'reference',
  format: 'image/jpeg',
  sizes: { original: 64, view: 32, thumbnail: 16 },
}

// Runs against the local R2 and D1 emulation, not stand-ins.
describe('private images', () => {
  let platform: PlatformProxy<ApiEnv>
  let env: ApiEnv

  beforeAll(async () => {
    platform = await getPlatformProxy<ApiEnv>({ persist: false })
    env = { ...platform.env, APP_ENV: 'local' }
    // The image list also reads which session each photo belongs to.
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
    await env.DB.prepare('DELETE FROM images').run()
    const bucket = env.FILES as unknown as { delete(keys: string[]): Promise<void> }
    await bucket.delete(VARIANTS.map((variant) => `images/${ID}/${variant}`))
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const request = (path: string, init?: RequestInit, bindings = env) =>
    app.request(`http://localhost/api/images${path}`, init, bindings)

  const create = (body: unknown = image, type = 'application/json') =>
    request('', {
      method: 'POST',
      headers: { 'Content-Type': type },
      body: JSON.stringify(body),
    })

  const put = (variant: string, body: Uint8Array<ArrayBuffer>, id = ID) =>
    request(`/${id}/${variant}`, { method: 'PUT', body })

  const complete = () => request(`/${ID}/complete`, { method: 'POST' })

  async function upload() {
    await create()
    for (const variant of VARIANTS) await put(variant, files[variant])
    return complete()
  }

  it('stores the three files untouched and lists the image once complete', async () => {
    expect((await create()).status).toBe(201)
    for (const variant of VARIANTS) expect((await put(variant, files[variant])).status).toBe(204)
    expect(await (await request('')).json()).toEqual([])

    expect((await complete()).status).toBe(204)

    expect(await (await request('')).json()).toEqual([
      {
        id: ID,
        kind: 'reference',
        format: 'image/jpeg',
        appointmentId: null,
        createdAt: expect.any(String),
      },
    ])
    for (const variant of VARIANTS) {
      const response = await request(`/${ID}/${variant}`)
      expect(response.status).toBe(200)
      expect(response.headers.get('Content-Type')).toBe('image/jpeg')
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(files[variant])
    }
  })

  it('denies anonymous access to a stored image', async () => {
    await upload()

    const production = { ...env, APP_ENV: 'production' }
    const response = await request(`/${ID}/original`, undefined, production)

    expect(response.status).toBe(503)
    const protectedEnv = {
      ...production,
      ACCESS_TEAM_DOMAIN: 'https://studio.cloudflareaccess.com',
      ACCESS_AUD: 'aud',
      ACCESS_ALLOWED_EMAILS: 'artist@example.com',
    }
    expect((await request(`/${ID}/original`, undefined, protectedEnv)).status).toBe(401)
    expect((await request('', undefined, protectedEnv)).status).toBe(401)
  })

  it('can repeat every step of an upload', async () => {
    await create()
    expect((await create()).status).toBe(200)
    await upload()

    expect((await complete()).status).toBe(204)
    expect(await (await request('')).json()).toHaveLength(1)
  })

  it('never overwrites a stored image', async () => {
    await upload()

    expect((await put('original', jpeg(64))).status).toBe(409)
    expect((await create({ ...image, kind: 'sketch' })).status).toBe(409)
  })

  it.each(VARIANTS)('refuses a %s above its size limit', async (variant) => {
    const sizes = { ...image.sizes, [variant]: MAX_BYTES[variant] + 1 }
    const response = await create({ ...image, sizes })

    expect(response.status).toBe(413)
    expect(await response.json()).toEqual({ error: 'file_too_large' })
  })

  it('refuses an image that does not fit in the total space, keeping what is stored', async () => {
    const used = MAX_TOTAL_BYTES - 100
    await env.DB.prepare(
      `INSERT INTO images VALUES ('old', 'sketch', 'image/png', ?, 0, 0, 'ready', '2026-01-01')`,
    )
      .bind(used)
      .run()

    const response = await create()

    expect(response.status).toBe(507)
    expect(await response.json()).toEqual({ error: 'quota_exceeded' })
    expect(await (await request('')).json()).toHaveLength(1)
  })

  it.each([
    ['a different size', jpeg(65), 413],
    ['a shorter body', jpeg(63), 400],
    ['another format', new Uint8Array(64), 415],
  ])('refuses a file with %s', async (_, body, status) => {
    await create()

    expect((await put('original', body)).status).toBe(status)
    expect((await complete()).status).toBe(409)
  })

  it('refuses invalid requests', async () => {
    expect((await create({ ...image, id: '../x' })).status).toBe(400)
    expect((await create({ ...image, format: 'image/svg+xml' })).status).toBe(400)
    expect((await create(image, 'text/plain')).status).toBe(415)
    expect((await put('original', files.original)).status).toBe(404)
    expect((await request(`/${ID}/original`)).status).toBe(404)
  })

  it('keeps the first bytes stored for a file, so an original is never replaced', async () => {
    await create()
    const other = jpeg(64)
    other[63] = 1

    await put('original', files.original)
    expect((await put('original', other)).status).toBe(204)
    await put('view', files.view)
    await put('thumbnail', files.thumbnail)
    expect((await complete()).status).toBe(204)

    const stored = await (await request(`/${ID}/original`)).arrayBuffer()
    expect(new Uint8Array(stored)).toEqual(files.original)
  })

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x'])(
    'reserves nothing for a %s request',
    async (type) => {
      expect((await create(image, type)).status).toBe(415)
      expect((await put('original', files.original)).status).toBe(404)
    },
  )

  it('reserves an image once when the same request arrives twice at once', async () => {
    const responses = await Promise.all([create(), create()])

    expect(responses.map((response) => response.status).sort()).toEqual([200, 201])
  })

  it('gives the last free space to only one of two concurrent uploads', async () => {
    await env.DB.prepare(
      `INSERT INTO images VALUES ('old', 'sketch', 'image/png', ?, 0, 0, 'ready', '2026-01-01')`,
    )
      .bind(MAX_TOTAL_BYTES - 112)
      .run()
    const other = { ...image, id: '22222222-2222-4222-8222-222222222222' }

    const responses = await Promise.all([create(), create(other)])

    expect(responses.map((response) => response.status).sort()).toEqual([201, 507])
  })

  it('reports a storage failure so the upload can be retried', async () => {
    await create()
    const failing = {
      ...env,
      FILES: {
        get: env.FILES.get.bind(env.FILES),
        delete: env.FILES.delete.bind(env.FILES),
        put: () => Promise.reject(new Error('R2 is down')),
      },
    }

    const response = await request(
      `/${ID}/original`,
      { method: 'PUT', body: files.original },
      failing,
    )

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'storage_unavailable' })
    expect((await upload()).status).toBe(204)
  })
})
