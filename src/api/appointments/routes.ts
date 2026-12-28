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

const SELECT = `SELECT a.id, a.project_id AS projectId, projects.client_id AS clientId,
  c.name AS clientName, projects.description AS projectDescription, a.starts_at AS startsAt,
  a.price_cents AS priceCents, a.status, ${COVER_IMAGE} AS coverImageId
  FROM appointments a
  JOIN projects ON projects.id = a.project_id
  JOIN clients c ON c.id = projects.client_id`

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const findAppointment = (env: ApiEnv, id: string) =>
  env.DB.prepare(`${SELECT} WHERE a.id = ?`).bind(id).first<Appointment>()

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
  allowSameStart: boolean
}

const text = (value: unknown) => (typeof value === 'string' ? value : null)

function parseBooking(body: Record<string, unknown>): Booking | null {
  const { priceCents = null, status = 'pending', description = '' } = body
  const id = text(body.id)
  const startsAt = toStartsAt(text(body.date) ?? '', text(body.time) ?? '')
  const projectId = text(body.projectId)
  const clientId = text(body.clientId)
  if (!id || !UUID.test(id) || !startsAt || typeof description !== 'string') return null
  if ((projectId === null) === (clientId === null)) return null
  if (!APPOINTMENT_STATUSES.includes(status as AppointmentStatus)) return null
  if (
    priceCents !== null &&
    !(
      Number.isInteger(priceCents) &&
      Number(priceCents) >= 0 &&
      Number(priceCents) <= MAX_PRICE_CENTS
    )
  ) {
    return null
  }
  return {
    id,
    startsAt,
    priceCents: priceCents as number | null,
    status: status as AppointmentStatus,
    projectId,
    clientId,
    description: description.trim(),
    allowSameStart: body.allowSameStart === true,
  }
}

/** Whether a stored appointment is what this request asks for. */
const isSameBooking = (saved: Appointment, booking: Booking) =>
  saved.startsAt === booking.startsAt &&
  saved.priceCents === booking.priceCents &&
  saved.status === booking.status &&
  (booking.projectId
    ? saved.projectId === booking.projectId
    : saved.clientId === booking.clientId && saved.projectDescription === booking.description)

/** A repeated request answers with what the first one saved, unless it now asks for something else. */
const repeated = (c: Context, saved: Appointment, booking: Booking, status: 200 | 201) =>
  isSameBooking(saved, booking)
    ? c.json(saved, status)
    : c.json({ error: 'already_saved', appointment: saved }, 409)

export const appointments = new Hono<{ Bindings: ApiEnv }>()

/** The appointments of the studio days `from` to `to`, both included, cancelled ones too. */
appointments.get('/', async (c) => {
  const { from = '', to = '' } = c.req.query()
  if (!isDate(from) || !isDate(to) || from > to) return c.json({ error: 'invalid_request' }, 400)
  // The studio changes its clocks after 01:00, so every day has a midnight.
  const { results } = await c.env.DB.prepare(
    `${SELECT} WHERE a.starts_at >= ? AND a.starts_at < ? ORDER BY a.starts_at, a.created_at`,
  )
    .bind(toStartsAt(from, '00:00'), toStartsAt(addDays(to, 1), '00:00'))
    .all<Appointment>()
  return c.json(results)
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
  const target = booking.projectId
    ? DB.prepare('SELECT id FROM projects WHERE id = ?').bind(booking.projectId)
    : DB.prepare('SELECT id FROM clients WHERE id = ?').bind(booking.clientId)
  if (!(await target.first())) return c.json({ error: 'not_found' }, 404)

  if (!booking.allowSameStart) {
    const { results } = await DB.prepare(
      `${SELECT} WHERE a.starts_at = ? AND a.status != 'cancelled'`,
    )
      .bind(booking.startsAt)
      .all<Appointment>()
    // The same request may have been saved since it was looked up above.
    const matches = results.filter((match) => match.id !== booking.id)
    if (matches.length > 0) return c.json({ error: 'same_start', matches }, 409)
  }

  const now = new Date().toISOString()
  const projectId = booking.projectId ?? crypto.randomUUID()
  const insert = DB.prepare(
    `INSERT INTO appointments (id, project_id, starts_at, price_cents, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING`,
  ).bind(booking.id, projectId, booking.startsAt, booking.priceCents, booking.status, now)

  if (booking.projectId) await insert.run()
  else {
    // One transaction: a repeated request must not leave a second blank tattoo behind.
    await DB.batch([
      DB.prepare(
        `INSERT INTO projects (id, client_id, description, created_at)
         SELECT ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM appointments WHERE id = ?)`,
      ).bind(projectId, booking.clientId, booking.description, now, booking.id),
      insert,
    ])
  }
  // Another request with this id may have been stored first.
  return repeated(c, (await findAppointment(c.env, booking.id))!, booking, 201)
})
