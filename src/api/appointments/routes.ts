import { Hono, type Context } from 'hono'
import {
  addDays,
  APPOINTMENT_STATUSES,
  isDate,
  MAX_PRICE_CENTS,
  toStartsAt,
  type Appointment,
  type AppointmentStatus,
} from '../../shared/appointments'
import type { ApiEnv } from '../access'
import { isJson, readJson } from '../json'
import { COVER_IMAGE } from '../projects/covers'
import { takenBy } from '../projects/kind'

const SELECT = `SELECT a.id, a.project_id AS projectId, projects.client_id AS clientId,
  c.name AS clientName, projects.description AS projectDescription,
  projects.multi_session AS multiSession, a.starts_at AS startsAt,
  a.price_cents AS priceCents, a.status, a.notes, a.version, ${COVER_IMAGE} AS coverImageId,
  CASE WHEN projects.multi_session = 1 AND a.status != 'cancelled' THEN
    (SELECT COUNT(*) FROM appointments s
     WHERE s.project_id = a.project_id AND s.status != 'cancelled'
       AND (s.starts_at, s.created_at, s.id) <= (a.starts_at, a.created_at, a.id))
  END AS sessionNumber
  FROM appointments a
  JOIN projects ON projects.id = a.project_id
  JOIN clients c ON c.id = projects.client_id`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** SQLite has no booleans: they are read as 0 or 1. */
type Row = Omit<Appointment, 'multiSession'> & { multiSession: number }

const toAppointment = (row: Row): Appointment => ({
  ...row,
  multiSession: row.multiSession === 1,
})

async function findAppointment(env: ApiEnv, id: string) {
  const row = await env.DB.prepare(`${SELECT} WHERE a.id = ?`).bind(id).first<Row>()
  return row && toAppointment(row)
}

/** Whether that tattoo is of one session and another appointment than `id` holds it. */
async function isTaken(env: ApiEnv, projectId: string, id: string) {
  const row = await env.DB.prepare(`SELECT ${takenBy('?')} AS taken FROM projects WHERE id = ?`)
    .bind(id, projectId)
    .first<{ taken: number }>()
  return row && row.taken === 1
}

// Not a 409: an app left open from before reads those here as already saved or changed elsewhere.
const oneSession = (c: Context) => c.json({ error: 'one_session' }, 422)

interface Booking {
  id: string
  startsAt: string
  priceCents: number | null
  status: AppointmentStatus
  /** A session of this tattoo, or of a new one for this client. */
  projectId: string | null
  clientId: string | null
  /** Only for a new tattoo. */
  description: string
  multiSession: boolean
  allowSameStart: boolean
}

const isStatus = (value: unknown): value is AppointmentStatus =>
  APPOINTMENT_STATUSES.includes(value as AppointmentStatus)

const isPrice = (value: unknown): value is number | null =>
  value === null ||
  (Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_PRICE_CENTS)

const text = (value: unknown) => (typeof value === 'string' ? value : null)

function parseBooking(body: Record<string, unknown>): Booking | null {
  const { priceCents = null, status = 'pending', description = '', multiSession = false } = body
  const id = text(body.id)
  const startsAt = toStartsAt(text(body.date) ?? '', text(body.time) ?? '')
  const projectId = text(body.projectId)
  const clientId = text(body.clientId)
  if (!id || !UUID.test(id) || !startsAt || typeof description !== 'string') return null
  if ((projectId === null) === (clientId === null)) return null
  if (!isStatus(status) || !isPrice(priceCents) || typeof multiSession !== 'boolean') return null
  return {
    id,
    startsAt,
    priceCents,
    status,
    projectId,
    clientId,
    description: description.trim(),
    multiSession,
    allowSameStart: body.allowSameStart === true,
  }
}

/** The whole editable state of a session, with the version it was changed from. */
interface Change {
  version: number
  startsAt: string
  priceCents: number | null
  status: AppointmentStatus
  notes: string
  allowSameStart: boolean
}

function parseChange(body: Record<string, unknown>): Change | null {
  const { version, priceCents, status, notes } = body
  const startsAt = toStartsAt(text(body.date) ?? '', text(body.time) ?? '')
  if (!Number.isInteger(version) || !startsAt || typeof notes !== 'string') return null
  if (!isStatus(status) || !isPrice(priceCents)) return null
  return {
    version: Number(version),
    startsAt,
    priceCents,
    status,
    notes: notes.trim(),
    allowSameStart: body.allowSameStart === true,
  }
}

const isSameState = (saved: Appointment, change: Change) =>
  saved.startsAt === change.startsAt &&
  saved.priceCents === change.priceCents &&
  saved.status === change.status &&
  saved.notes === change.notes

/** The other active appointments that start at that moment. */
async function sameStart(env: ApiEnv, startsAt: string, id: string) {
  const { results } = await env.DB.prepare(
    `${SELECT} WHERE a.starts_at = ? AND a.status != 'cancelled' AND a.id != ?`,
  )
    .bind(startsAt, id)
    .all<Row>()
  return results.map(toAppointment)
}

/** Whether a stored appointment is what this request asks for. */
const isSameBooking = (saved: Appointment, booking: Booking) =>
  saved.startsAt === booking.startsAt &&
  saved.priceCents === booking.priceCents &&
  saved.status === booking.status &&
  (booking.projectId
    ? saved.projectId === booking.projectId
    : saved.clientId === booking.clientId &&
      saved.projectDescription === booking.description &&
      saved.multiSession === booking.multiSession)

/** A repeated request answers with what the first one saved, unless it now asks for something else. */
const repeated = (c: Context, saved: Appointment, booking: Booking, status: 200 | 201) =>
  isSameBooking(saved, booking)
    ? c.json(saved, status)
    : c.json({ error: 'already_saved', appointment: saved }, 409)

export const appointments = new Hono<{ Bindings: ApiEnv }>()

/**
 * The appointments of the studio days `from` to `to`, both included, or the whole history of
 * `clientId`, newest first. Cancelled ones too.
 */
appointments.get('/', async (c) => {
  const { from = '', to = '', clientId } = c.req.query()
  if (clientId) {
    const { results } = await c.env.DB.prepare(
      `${SELECT} WHERE projects.client_id = ? ORDER BY a.starts_at DESC, a.created_at DESC`,
    )
      .bind(clientId)
      .all<Row>()
    return c.json(results.map(toAppointment))
  }
  if (!isDate(from) || !isDate(to) || from > to) return c.json({ error: 'invalid_request' }, 400)
  // The studio changes its clocks after 01:00, so every day has a midnight.
  const { results } = await c.env.DB.prepare(
    `${SELECT} WHERE a.starts_at >= ? AND a.starts_at < ? ORDER BY a.starts_at, a.created_at`,
  )
    .bind(toStartsAt(from, '00:00'), toStartsAt(addDays(to, 1), '00:00'))
    .all<Row>()
  return c.json(results.map(toAppointment))
})

appointments.get('/:id', async (c) => {
  const appointment = await findAppointment(c.env, c.req.param('id'))
  return appointment ? c.json(appointment) : c.json({ error: 'not_found' }, 404)
})

appointments.post('/', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const body = await readJson(c)
  const booking = body && parseBooking(body)
  if (!booking) return c.json({ error: 'invalid_request' }, 400)

  const saved = await findAppointment(c.env, booking.id)
  if (saved) return repeated(c, saved, booking, 200)

  const { DB } = c.env
  if (booking.projectId) {
    const taken = await isTaken(c.env, booking.projectId, booking.id)
    if (taken === null) return c.json({ error: 'not_found' }, 404)
    if (taken && booking.status !== 'cancelled') return oneSession(c)
  } else {
    const client = DB.prepare('SELECT id FROM clients WHERE id = ?').bind(booking.clientId)
    if (!(await client.first())) return c.json({ error: 'not_found' }, 404)
  }

  if (!booking.allowSameStart) {
    // The same request may have been saved since it was looked up above.
    const matches = await sameStart(c.env, booking.startsAt, booking.id)
    if (matches.length > 0) return c.json({ error: 'same_start', matches }, 409)
  }

  const now = new Date().toISOString()
  const projectId = booking.projectId ?? crypto.randomUUID()
  // Asked again by the insert: another booking may take a one-session tattoo meanwhile.
  const insert = DB.prepare(
    `INSERT INTO appointments (id, project_id, starts_at, price_cents, status, created_at)
     SELECT ?, ?, ?, ?, ?, ? WHERE ? = 'cancelled' OR NOT EXISTS
       (SELECT 1 FROM projects WHERE id = ? AND ${takenBy('?')})
     ON CONFLICT (id) DO NOTHING`,
  ).bind(
    booking.id,
    projectId,
    booking.startsAt,
    booking.priceCents,
    booking.status,
    now,
    booking.status,
    projectId,
    booking.id,
  )

  if (booking.projectId) await insert.run()
  else {
    // One transaction: a repeated request must not leave a second blank tattoo behind.
    await DB.batch([
      DB.prepare(
        `INSERT INTO projects (id, client_id, description, multi_session, created_at)
         SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE id = ?)`,
      ).bind(
        projectId,
        booking.clientId,
        booking.description,
        Number(booking.multiSession),
        now,
        booking.id,
      ),
      insert,
    ])
  }
  // Another request with this id may have been stored first.
  const stored = await findAppointment(c.env, booking.id)
  return stored ? repeated(c, stored, booking, 201) : oneSession(c)
})

appointments.put('/:id', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const body = await readJson(c)
  const change = body && parseChange(body)
  if (!change) return c.json({ error: 'invalid_request' }, 400)

  const saved = await findAppointment(c.env, c.req.param('id'))
  if (!saved) return c.json({ error: 'not_found' }, 404)
  // A resent change answers with what it saved; any other one made from an old copy is refused.
  const outdated = (current: Appointment) =>
    isSameState(current, change)
      ? c.json(current)
      : c.json({ error: 'changed', appointment: current }, 409)
  if (saved.version !== change.version) return outdated(saved)

  // Back from being cancelled, it needs its tattoo to take it again.
  const returns = saved.status === 'cancelled' && change.status !== 'cancelled'
  if (returns && (await isTaken(c.env, saved.projectId, saved.id))) return oneSession(c)

  // Only a session that takes a start can collide: moved, or back from being cancelled.
  const takesStart =
    change.status !== 'cancelled' &&
    (change.startsAt !== saved.startsAt || saved.status === 'cancelled')
  if (takesStart && !change.allowSameStart) {
    const matches = await sameStart(c.env, change.startsAt, saved.id)
    if (matches.length > 0) return c.json({ error: 'same_start', matches }, 409)
  }

  // The version and the tattoo are checked again by the update: another change may have arrived.
  const { meta } = await c.env.DB.prepare(
    `UPDATE appointments SET starts_at = ?, price_cents = ?, status = ?, notes = ?,
       version = version + 1
     WHERE id = ? AND version = ? AND (status != 'cancelled' OR ? = 'cancelled' OR NOT EXISTS
       (SELECT 1 FROM projects WHERE id = appointments.project_id AND ${takenBy('?')}))`,
  )
    .bind(
      change.startsAt,
      change.priceCents,
      change.status,
      change.notes,
      saved.id,
      saved.version,
      change.status,
      saved.id,
    )
    .run()
  const current = await findAppointment(c.env, saved.id)
  // It may have been deleted meanwhile.
  if (!current) return c.json({ error: 'not_found' }, 404)
  if (meta.changes > 0) return c.json(current)
  // Unchanged since it was read, so it is its tattoo that refused it.
  return current.version === saved.version ? oneSession(c) : outdated(current)
})

/**
 * Deletes a session for good, only as it was when opened. The tattoo keeps its progress photos.
 * Repeating it answers the same.
 */
appointments.delete('/:id', async (c) => {
  const { version = '' } = c.req.query()
  if (!/^\d+$/.test(version)) return c.json({ error: 'invalid_request' }, 400)
  const { DB } = c.env
  const id = c.req.param('id')
  // One transaction, so a refused deletion does not unlink the photos either.
  await DB.batch([
    DB.prepare(
      `DELETE FROM appointment_images WHERE appointment_id =
         (SELECT id FROM appointments WHERE id = ? AND version = ?)`,
    ).bind(id, Number(version)),
    DB.prepare('DELETE FROM appointments WHERE id = ? AND version = ?').bind(id, Number(version)),
  ])
  const kept = await findAppointment(c.env, id)
  return kept ? c.json({ error: 'changed', appointment: kept }, 409) : c.body(null, 204)
})
