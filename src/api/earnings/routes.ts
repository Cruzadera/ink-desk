import { Hono } from 'hono'
import { addDays, addMonths, isDate, toStartsAt, weekOf } from '../../shared/appointments'
import type { Earnings, Period } from '../../shared/earnings'
import type { ApiEnv } from '../access'

/** The first and last studio date of the week or month of `date`. */
function datesOf(period: Period, date: string): [string, string] {
  if (period === 'week') {
    const week = weekOf(date)
    return [week[0]!, week[6]!]
  }
  const first = `${date.slice(0, 7)}-01`
  return [first, addDays(addMonths(first, 1), -1)]
}

export const earnings = new Hono<{ Bindings: ApiEnv }>()

/** The total of the week or month (`period`) of `date`. Only completed appointments count. */
earnings.get('/', async (c) => {
  const { period, date = '' } = c.req.query()
  if ((period !== 'week' && period !== 'month') || !isDate(date)) {
    return c.json({ error: 'invalid_request' }, 400)
  }
  const [from, to] = datesOf(period, date)
  const total = await c.env.DB.prepare(
    `SELECT COALESCE(SUM(price_cents), 0) AS totalCents, COUNT(*) AS completed,
       COUNT(*) - COUNT(price_cents) AS unpriced
     FROM appointments WHERE status = 'completed' AND starts_at >= ? AND starts_at < ?`,
  )
    .bind(toStartsAt(from, '00:00'), toStartsAt(addDays(to, 1), '00:00'))
    .first<Earnings>()
  return c.json(total!)
})
