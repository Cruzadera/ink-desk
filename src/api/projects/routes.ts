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
import { takenBy } from './kind'

const COLUMNS = `id, client_id AS clientId, description, body_area AS bodyArea, size, style, notes,
  status, final_image_id AS finalImageId, multi_session AS multiSession,
  NOT (${takenBy("''")}) AS bookable`

/** SQLite has no booleans: they are read as 0 or 1. */
type Row<T extends Project> = Omit<T, 'multiSession' | 'bookable'> & {
  multiSession: number
  bookable: number
}

const toProject = <T extends Project>(row: Row<T>) =>
  ({ ...row, multiSession: row.multiSession === 1, bookable: row.bookable === 1 }) as T

async function findProject(env: ApiEnv, id: string) {
  const row = await env.DB.prepare(`SELECT ${COLUMNS} FROM projects WHERE id = ?`)
    .bind(id)
    .first<Row<Project>>()
  return row && toProject<Project>(row)
}

/** The kind may be left out: a new tattoo is of one session, and an edited one keeps its own. */
type Input = Omit<ProjectData, 'multiSession'> & { multiSession?: boolean }

function parseProject(body: Record<string, unknown>): Input | null {
  const { status = 'pending', multiSession } = body
  if (!PROJECT_STATUSES.includes(status as ProjectData['status'])) return null
  if (multiSession !== undefined && typeof multiSession !== 'boolean') return null
  const texts = PROJECT_TEXTS.map((field) => [field, body[field] ?? ''] as const)
  if (!texts.every(([, value]) => typeof value === 'string')) return null
  const trimmed = texts.map(([field, value]) => [field, (value as string).trim()])
  return { ...Object.fromEntries(trimmed), status, multiSession } as Input
}

const values = (data: Input) => [...PROJECT_TEXTS.map((field) => data[field]), data.status]

export const projects = new Hono<{ Bindings: ApiEnv }>()

projects.get('/', async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS}, ${COVER_IMAGE} AS coverImageId FROM projects
     WHERE client_id = ? ORDER BY created_at DESC, id`,
  )
    .bind(c.req.query('clientId') ?? '')
    .all<Row<ListedProject>>()
  return c.json(results.map((row) => toProject<ListedProject>(row)))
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
  const { multiSession = false } = data
  await c.env.DB.prepare(
    `INSERT INTO projects
       (id, client_id, description, body_area, size, style, notes, status, multi_session,
        created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(id, body.clientId, ...values(data), Number(multiSession), new Date().toISOString())
    .run()
  return c.json<Project>(
    { id, clientId: body.clientId, ...data, multiSession, finalImageId: null, bookable: true },
    201,
  )
})

projects.put('/:id', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const project = await findProject(c.env, c.req.param('id'))
  if (!project) return c.json({ error: 'not_found' }, 404)
  const body = await readJson(c)
  const data = body && parseProject(body)
  if (!data) return c.json({ error: 'invalid_request' }, 400)
  const kind = data.multiSession === undefined ? null : Number(data.multiSession)
  // Counted by the update itself: an appointment may be booked meanwhile.
  const { meta } = await c.env.DB.prepare(
    `UPDATE projects
     SET description = ?, body_area = ?, size = ?, style = ?, notes = ?, status = ?,
       multi_session = COALESCE(?, multi_session)
     WHERE id = ? AND (COALESCE(?, multi_session) = 1 OR (SELECT COUNT(*) FROM appointments
       WHERE project_id = projects.id AND status != 'cancelled') <= 1)`,
  )
    .bind(...values(data), kind, project.id, kind)
    .run()
  const current = await findProject(c.env, project.id)
  // It may have been deleted meanwhile, with its client.
  if (!current) return c.json({ error: 'not_found' }, 404)
  if (meta.changes === 0) return c.json({ error: 'several_sessions' }, 409)
  return c.json<Project>(current)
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
