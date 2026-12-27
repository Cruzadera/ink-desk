import { Hono } from 'hono'
import type { Health } from '../shared/health'
import { requireAllowedAccount, type ApiEnv } from './access'

export type { ApiEnv } from './access'

export const app = new Hono<{ Bindings: ApiEnv }>().basePath('/api')

// Registered before any route, so new routes are protected by default.
app.use('*', requireAllowedAccount)

app.get('/health', (c) => c.json<Health>({ status: 'ok', environment: c.env.APP_ENV }))

// Opening this URL makes Access ask for a sign-in; it then returns here.
app.get('/login', (c) => c.redirect('/'))

app.all('*', (c) => c.json({ error: 'not_found' }, 404))
