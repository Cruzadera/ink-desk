import { Hono } from 'hono'
import {
  PROJECT_STATUSES,
  PROJECT_TEXTS,
  type Project,
  type ListedProject,
  type ProjectData,
} from '../../shared/projects'
import type { ApiEnv } from '../access'
import { listImages } from '../images/list'
import { isJson, readJson } from '../json'
import { COVER_IMAGE } from './covers'

const COLUMNS = `id, client_id AS clientId, description, body_area AS bodyArea, size, style, notes,
  status, final_image_id AS finalImageId`

const findProject = (env: ApiEnv, id: string) =>
  env.DB.prepare(`SELECT ${COLUMNS} FROM projects WHERE id = ?`).bind(id).first<Project>()

function parseProject(body: Record<string, unknown>): ProjectData | null {
  const { status = 'pending' } = body
  if (!PROJECT_STATUSES.includes(status as ProjectData['status'])) return null
  const texts = PROJECT_TEXTS.map((field) => [field, body[field] ?? ''] as const)
  if (!texts.every(([, value]) => typeof value === 'string')) return null
  const trimmed = texts.map(([field, value]) => [field, (value as string).trim()])
  return { ...Object.fromEntries(trimmed), status } as ProjectData
}

const values = (data: ProjectData) => [...PROJECT_TEXTS.map((field) => data[field]), data.status]

export const projects = new Hono<{ Bindings: ApiEnv }>()

projects.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS}, ${COVER_IMAGE} AS coverImageId FROM projects
     WHERE client_id = ? ORDER BY created_at DESC, id`,
  )
    .bind(c.req.query('clientId') ?? '')
    .all<ListedProject>()
  return c.json(results)
})

projects.get('/:id', async (c) => {
  const project = await findProject(c.env, c.req.param('id'))
  return project ? c.json(project) : c.json({ error: 'not_found' }, 404)
})

projects.post('/', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const body = await readJson(c)
  const data = body && parseProject(body)
  if (!data || typeof body.clientId !== 'string') return c.json({ error: 'invalid_request' }, 400)
  const client = await c.env.DB.prepare('SELECT id FROM clients WHERE id = ?')
    .bind(body.clientId)
    .first()
  if (!client) return c.json({ error: 'not_found' }, 404)

  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    `INSERT INTO projects
       (id, client_id, description, body_area, size, style, notes, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, body.clientId, ...values(data), new Date().toISOString())
    .run()
  return c.json<Project>({ id, clientId: body.clientId, ...data, finalImageId: null }, 201)
})

projects.put('/:id', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const project = await findProject(c.env, c.req.param('id'))
  if (!project) return c.json({ error: 'not_found' }, 404)
  const body = await readJson(c)
  const data = body && parseProject(body)
  if (!data) return c.json({ error: 'invalid_request' }, 400)
  await c.env.DB.prepare(
    `UPDATE projects
     SET description = ?, body_area = ?, size = ?, style = ?, notes = ?, status = ?
     WHERE id = ?`,
  )
    .bind(...values(data), project.id)
    .run()
  return c.json<Project>({ ...project, ...data })
})

projects.get('/:id/images', async (c) => {
  const project = await findProject(c.env, c.req.param('id'))
  if (!project) return c.json({ error: 'not_found' }, 404)
  return c.json(await listImages(c.env, project.id))
})

projects.put('/:id/final-image', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const { imageId } = (await readJson(c)) ?? {}
  if (imageId !== null && typeof imageId !== 'string') {
    return c.json({ error: 'invalid_request' }, 400)
  }
  const project = await findProject(c.env, c.req.param('id'))
  if (!project) return c.json({ error: 'not_found' }, 404)
  if (imageId !== null) {
    const images = await listImages(c.env, project.id)
    if (!images.some((image) => image.id === imageId)) return c.json({ error: 'not_found' }, 404)
  }
  await c.env.DB.prepare('UPDATE projects SET final_image_id = ? WHERE id = ?')
    .bind(imageId, project.id)
    .run()
  return c.json<Project>({ ...project, finalImageId: imageId })
})
