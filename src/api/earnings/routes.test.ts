import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy, type PlatformProxy } from 'wrangler'
import type { AppointmentStatus } from '../../shared/appointments'
import { app } from '../app'
import type { ApiEnv } from '../access'

// Runs against the local D1 emulation.
describe('earnings', () => {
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
    await env.DB.prepare(
      "INSERT INTO clients (id, name, phone, created_at) VALUES ('client-1', 'Lucía', '+34600112233', '')",
    ).run()
    await env.DB.prepare(
      "INSERT INTO projects (id, client_id, description, created_at) VALUES ('project-1', 'client-1', 'Golondrina', '')",
    ).run()
  }, 30_000)

  beforeEach(async () => {
    await env.DB.prepare('DELETE FROM appointments').run()
  })

  afterAll(async () => {
    await platform.dispose()
  })

  const add = (
    startsAt: string,
    priceCents: number | null,
    status: AppointmentStatus = 'completed',
  ) =>
    env.DB.prepare(
      `INSERT INTO appointments (id, project_id, starts_at, price_cents, status, created_at)
       VALUES (?, 'project-1', ?, ?, ?, '')`,
    )
      .bind(crypto.randomUUID(), new Date(startsAt).toISOString(), priceCents, status)
      .run()

  const get = (query: string) => app.request(`http://localhost/api/earnings?${query}`, {}, env)

  const earnings = async (period: 'week' | 'month', date: string) =>
    (await get(`period=${period}&date=${date}`)).json()

  it('adds the prices of the completed appointments of a week and of a month', async () => {
    await add('2027-01-05T10:00:00Z', 12_000)
    await add('2027-01-07T10:00:00Z', 8_050)
    await add('2027-01-20T10:00:00Z', 30_000)

    expect(await earnings('week', '2027-01-06')).toEqual({
      totalCents: 20_050,
      completed: 2,
      unpriced: 0,
    })
    expect(await earnings('month', '2027-01-06')).toEqual({
      totalCents: 50_050,
      completed: 3,
      unpriced: 0,
    })
  })

  it('leaves out cancelled, pending and confirmed appointments', async () => {
    await add('2027-01-05T10:00:00Z', 10_000)
    for (const status of ['cancelled', 'pending', 'confirmed'] as const) {
      await add('2027-01-05T11:00:00Z', 5_000, status)
      await add('2027-01-05T12:00:00Z', null, status)
    }

    expect(await earnings('week', '2027-01-05')).toEqual({
      totalCents: 10_000,
      completed: 1,
      unpriced: 0,
    })
  })

  it('counts the completed appointments without a price', async () => {
    await add('2027-01-05T10:00:00Z', null)
    await add('2027-01-06T10:00:00Z', null)
    await add('2027-01-07T10:00:00Z', 0)

    expect(await earnings('week', '2027-01-05')).toEqual({
      totalCents: 0,
      completed: 3,
      unpriced: 2,
    })
  })

  it('answers zero for a period without completed appointments', async () => {
    expect(await earnings('month', '2027-01-05')).toEqual({
      totalCents: 0,
      completed: 0,
      unpriced: 0,
    })
  })

  it('starts the week on Monday at midnight in Madrid, across the clock change', async () => {
    // The week of 22 to 28 March 2027 ends with the change to summer time.
    await add('2027-03-21T23:59:00+01:00', 1)
    await add('2027-03-22T00:00:00+01:00', 10)
    await add('2027-03-28T23:59:00+02:00', 100)
    await add('2027-03-29T00:00:00+02:00', 1_000)

    expect(await earnings('week', '2027-03-28')).toMatchObject({ totalCents: 110 })
  })

  it('starts the month at midnight in Madrid', async () => {
    await add('2027-02-28T23:59:00+01:00', 1)
    await add('2027-03-01T00:00:00+01:00', 10)
    await add('2027-03-31T23:59:00+02:00', 100)
    await add('2027-04-01T00:00:00+02:00', 1_000)

    expect(await earnings('month', '2027-03-15')).toMatchObject({ totalCents: 110 })
  })

  it('adds up a studio year, month by month', async () => {
    await add('2027-01-05T10:00:00Z', 12_000)
    await add('2027-01-20T10:00:00Z', 8_050)
    await add('2027-03-02T10:00:00Z', 30_000)
    await add('2027-12-15T10:00:00Z', null)
    await add('2027-03-03T10:00:00Z', 5_000, 'cancelled')

    expect(await (await get('period=year&date=2027-06-01')).json()).toEqual({
      totalCents: 50_050,
      completed: 4,
      unpriced: 1,
      months: [20_050, 0, 30_000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    })
  })

  it('starts the year and its months at midnight in Madrid', async () => {
    await add('2026-12-31T23:59:00+01:00', 1)
    await add('2027-01-01T00:00:00+01:00', 10)
    await add('2027-03-31T23:59:00+02:00', 100)
    await add('2027-04-01T00:00:00+02:00', 1_000)
    await add('2027-12-31T23:59:00+01:00', 10_000)
    await add('2028-01-01T00:00:00+01:00', 100_000)

    expect(await (await get('period=year&date=2027-06-01')).json()).toMatchObject({
      totalCents: 11_110,
      months: [10, 0, 100, 1_000, 0, 0, 0, 0, 0, 0, 0, 10_000],
    })
  })

  it.each([
    '',
    'date=2027-01-05',
    'period=decade&date=2027-01-05',
    'period=year',
    'period=week',
    'period=week&date=2027-02-30',
  ])('refuses the query "%s"', async (query) => {
    expect((await get(query)).status).toBe(400)
  })
})
