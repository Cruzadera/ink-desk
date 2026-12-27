import { Hono } from 'hono'
import type { Health } from '../shared/health'

export interface ApiEnv {
  APP_ENV: string
}

export const app = new Hono<{ Bindings: ApiEnv }>().basePath('/api')

app.get('/health', (c) => c.json<Health>({ status: 'ok', environment: c.env.APP_ENV }))

app.all('*', (c) => c.json({ error: 'not_found' }, 404))
