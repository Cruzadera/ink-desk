import { Hono } from 'hono'
import type { Health } from '../shared/health'
import { requireAllowedAccount, type ApiEnv } from './access'
import { appointments } from './appointments/routes'
import { clients } from './clients/routes'
import { earnings } from './earnings/routes'
import { images } from './images/routes'
import { projects } from './projects/routes'

export type { ApiEnv } from './access'

export const app = new Hono<{ Bindings: ApiEnv }>().basePath('/api')

// Client data stays out of the device caches (DT10).
app.use('*', async (c, next) => {
  await next()
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-store')
})

// Registered before any route, so new routes are protected by default.
app.use('*', requireAllowedAccount)

app.get('/health', (c) => c.json<Health>({ status: 'ok', environment: c.env.APP_ENV }))

// Opening this URL makes Access ask for a sign-in; it then returns here.
app.get('/login', (c) => c.redirect('/'))

app.route('/appointments', appointments)
app.route('/clients', clients)
app.route('/earnings', earnings)
app.route('/images', images)
app.route('/projects', projects)

// R2 or D1 failed: the device can retry.
app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'storage_unavailable' }, 503)
})

app.all('*', (c) => c.json({ error: 'not_found' }, 404))
