import { Hono } from 'hono'
import {
  addDays,
  addMonths,
  isDate,
  studioDate,
  toStartsAt,
  weekOf,
} from '../../shared/appointments'
import type { Earnings, Period, YearEarnings } from '../../shared/earnings'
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

/** A studio year, added up here so that each month starts at midnight in the studio. */
async function yearEarnings(env: ApiEnv, date: string): Promise<YearEarnings> {
  const year = Number(date.slice(0, 4))
  const { results } = await env.DB.prepare(
    `SELECT starts_at AS startsAt, price_cents AS priceCents
     FROM appointments WHERE status = 'completed' AND starts_at >= ? AND starts_at < ?`,
  )
    .bind(toStartsAt(`${year}-01-01`, '00:00'), toStartsAt(`${year + 1}-01-01`, '00:00'))
    .all<{ startsAt: string; priceCents: number | null }>()
  const months = Array.from({ length: 12 }, () => 0)
  for (const { startsAt, priceCents } of results) {
    months[Number(studioDate(startsAt).slice(5, 7)) - 1]! += priceCents ?? 0
  }
  return {
    totalCents: months.reduce((total, month) => total + month, 0),
    completed: results.length,
    unpriced: results.filter(({ priceCents }) => priceCents === null).length,
    months,
  }
}

export const earnings = new Hono<{ Bindings: ApiEnv }>()

/** The total of the week, month or year (`period`) of `date`. Only completed appointments count. */
earnings.get('/', async (c) => {
  const { period, date = '' } = c.req.query()
  if (period === 'year' && isDate(date)) return c.json(await yearEarnings(c.env, date))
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
