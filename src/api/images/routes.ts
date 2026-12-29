import { Hono } from 'hono'
import {
  detectFormat,
  fileKey,
  IMAGE_FORMATS,
  IMAGE_KINDS,
  MAX_BYTES,
  MAX_TOTAL_BYTES,
  VARIANTS,
  type NewImage,
  type Sizes,
  type StoredImage,
} from '../../shared/images'
import type { ApiEnv } from '../access'
import { listImages } from './list'

interface ImageRow {
  id: string
  kind: StoredImage['kind']
  format: StoredImage['format']
  original_bytes: number
  view_bytes: number
  thumbnail_bytes: number
  status: 'pending' | 'ready'
  created_at: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

function parseNewImage(body: unknown): NewImage | null {
  const { id, kind, format, sizes, projectId, appointmentId } = (body ?? {}) as Partial<NewImage>
  if (projectId !== undefined && typeof projectId !== 'string') return null
  if (appointmentId !== undefined && typeof appointmentId !== 'string') return null
  if (typeof id !== 'string' || !UUID.test(id)) return null
  if (!IMAGE_KINDS.includes(kind!) || !IMAGE_FORMATS.includes(format!)) return null
  if (!VARIANTS.every((v) => Number.isInteger(sizes?.[v]) && sizes![v] > 0)) return null
  return { id, kind: kind!, format: format!, sizes: sizes as Sizes, projectId, appointmentId }
}

const sameImage = (row: ImageRow, image: NewImage) =>
  row.kind === image.kind &&
  row.format === image.format &&
  VARIANTS.every((v) => row[`${v}_bytes`] === image.sizes[v])

/** False when the image already belongs to another project. */
async function linkImage(env: ApiEnv, imageId: string, projectId: string) {
  await env.DB.prepare(
    'INSERT INTO project_images (image_id, project_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
  )
    .bind(imageId, projectId)
    .run()
  const link = await env.DB.prepare('SELECT project_id FROM project_images WHERE image_id = ?')
    .bind(imageId)
    .first<{ project_id: string }>()
  return link?.project_id === projectId
}

/** False when the photo already belongs to another session. */
async function linkPhoto(env: ApiEnv, imageId: string, appointmentId: string) {
  await env.DB.prepare(
    'INSERT INTO appointment_images (image_id, appointment_id) VALUES (?, ?) ON CONFLICT DO NOTHING',
  )
    .bind(imageId, appointmentId)
    .run()
  const link = await env.DB.prepare(
    'SELECT appointment_id FROM appointment_images WHERE image_id = ?',
  )
    .bind(imageId)
    .first<{ appointment_id: string }>()
  return link?.appointment_id === appointmentId
}

export const images = new Hono<{ Bindings: ApiEnv }>()

const findImage = (env: ApiEnv, id: string) =>
  env.DB.prepare('SELECT * FROM images WHERE id = ?').bind(id).first<ImageRow>()

images.get('/', async (c) => c.json<StoredImage[]>(await listImages(c.env)))

// Step 1: reserve the image and its space. Repeating it for the same image is safe.
images.post('/', async (c) => {
  // A JSON content type makes a cross-site request need a preflight, which is never granted.
  if (!c.req.header('Content-Type')?.startsWith('application/json')) {
    return c.json({ error: 'unsupported_format' }, 415)
  }
  const image = parseNewImage(await c.req.json().catch(() => null))
  if (!image) return c.json({ error: 'invalid_request' }, 400)
  if (VARIANTS.some((v) => image.sizes[v] > MAX_BYTES[v])) {
    return c.json({ error: 'file_too_large' }, 413)
  }

  const { projectId, appointmentId } = image
  if (projectId !== undefined) {
    const project = await c.env.DB.prepare('SELECT id FROM projects WHERE id = ?')
      .bind(projectId)
      .first()
    if (!project) return c.json({ error: 'not_found' }, 404)
  }

  // A photo belongs to a session of the tattoo it is uploaded to.
  if (appointmentId !== undefined) {
    const session = await c.env.DB.prepare(
      'SELECT id FROM appointments WHERE id = ? AND project_id = ?',
    )
      .bind(appointmentId, projectId ?? null)
      .first()
    if (!session) return c.json({ error: 'not_found' }, 404)
  }

  const bytes = VARIANTS.reduce((total, v) => total + image.sizes[v], 0)
  // One statement, so two uploads at once cannot both take the last free space.
  const { meta } = await c.env.DB.prepare(
    `INSERT INTO images
       (id, kind, format, original_bytes, view_bytes, thumbnail_bytes, created_at)
     SELECT ?, ?, ?, ?, ?, ?, ?
     WHERE (SELECT COALESCE(SUM(original_bytes + view_bytes + thumbnail_bytes), 0) FROM images) + ? <= ?
     ON CONFLICT (id) DO NOTHING`,
  )
    .bind(
      image.id,
      image.kind,
      image.format,
      image.sizes.original,
      image.sizes.view,
      image.sizes.thumbnail,
      new Date().toISOString(),
      bytes,
      MAX_TOTAL_BYTES,
    )
    .run()
  const created = meta.changes > 0
  if (!created) {
    const existing = await findImage(c.env, image.id)
    if (!existing) return c.json({ error: 'quota_exceeded' }, 507)
    if (!sameImage(existing, image)) return c.json({ error: 'conflict' }, 409)
  }
  // Repeated too, so a retry completes an attempt that stopped before linking.
  if (projectId !== undefined && !(await linkImage(c.env, image.id, projectId))) {
    return c.json({ error: 'conflict' }, 409)
  }
  if (appointmentId !== undefined && !(await linkPhoto(c.env, image.id, appointmentId))) {
    return c.json({ error: 'conflict' }, 409)
  }
  return c.json({ id: image.id }, created ? 201 : 200)
})

// Step 2: one request per file, so the Worker never has to parse a large form.
images.put('/:id/:variant', async (c) => {
  const variant = VARIANTS.find((v) => v === c.req.param('variant'))
  const row = variant && (await findImage(c.env, c.req.param('id')))
  if (!variant || !row) return c.json({ error: 'not_found' }, 404)
  // A stored image is never overwritten.
  if (row.status === 'ready') return c.json({ error: 'conflict' }, 409)

  const expected = row[`${variant}_bytes`]
  // Refuse an oversized body before reading it into memory.
  if (Number(c.req.header('Content-Length') ?? 0) > expected) {
    return c.json({ error: 'file_too_large' }, 413)
  }
  const body = await c.req.arrayBuffer()
  if (body.byteLength > expected) return c.json({ error: 'file_too_large' }, 413)
  if (body.byteLength < expected) return c.json({ error: 'invalid_request' }, 400)
  const format = variant === 'original' ? row.format : 'image/jpeg'
  if (detectFormat(new Uint8Array(body, 0, Math.min(12, body.byteLength))) !== format) {
    return c.json({ error: 'unsupported_format' }, 415)
  }

  // Writes only if absent: a slower duplicate request cannot replace what is stored.
  await c.env.FILES.put(fileKey(row.id, variant), body, {
    onlyIf: new Headers({ 'If-None-Match': '*' }),
  })
  // The image may have been deleted with its client while the file was arriving.
  if (!(await findImage(c.env, row.id))) {
    await c.env.FILES.delete([fileKey(row.id, variant)])
    return c.json({ error: 'not_found' }, 404)
  }
  return c.body(null, 204)
})

// Step 3: the image is listed only once its three files are stored.
images.post('/:id/complete', async (c) => {
  const row = await findImage(c.env, c.req.param('id'))
  if (!row) return c.json({ error: 'not_found' }, 404)
  if (row.status !== 'ready') {
    for (const variant of VARIANTS) {
      if (!(await c.env.FILES.get(fileKey(row.id, variant)))) {
        return c.json({ error: 'incomplete_upload' }, 409)
      }
    }
    await c.env.DB.prepare("UPDATE images SET status = 'ready' WHERE id = ?").bind(row.id).run()
  }
  return c.body(null, 204)
})

images.get('/:id/:variant', async (c) => {
  const variant = VARIANTS.find((v) => v === c.req.param('variant'))
  const row = variant && (await findImage(c.env, c.req.param('id')))
  if (!variant || !row || row.status !== 'ready') return c.json({ error: 'not_found' }, 404)
  const file = await c.env.FILES.get(fileKey(row.id, variant))
  if (!file) return c.json({ error: 'not_found' }, 404)
  return c.body(await file.arrayBuffer(), 200, {
    'Content-Type': variant === 'original' ? row.format : 'image/jpeg',
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  })
})
