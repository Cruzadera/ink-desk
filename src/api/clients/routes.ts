import { Hono, type Context } from 'hono'
import { matchesClient, normalizePhone, type Client, type ClientData } from '../../shared/clients'
import type { ApiEnv } from '../access'

type ClientContext = Context<{ Bindings: ApiEnv }>

interface ClientRow extends ClientData {
  id: string
  archived: number
}

const COLUMNS = 'id, name, phone, notes, archived'

const toClient = ({ id, name, phone, notes, archived }: ClientRow): Client => ({
  id,
  name,
  phone,
  notes,
  archived: archived === 1,
})

async function allClients(env: ApiEnv) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS} FROM clients`).all<ClientRow>()
  const byName = new Intl.Collator('es')
  return results.map(toClient).sort((a, b) => byName.compare(a.name, b.name))
}

async function findClient(env: ApiEnv, id: string) {
  const row = await env.DB.prepare(`SELECT ${COLUMNS} FROM clients WHERE id = ?`)
    .bind(id)
    .first<ClientRow>()
  return row && toClient(row)
}

// A JSON content type makes a cross-site request need a preflight, which is never granted.
async function readJson(c: ClientContext): Promise<Record<string, unknown> | null> {
  const body: unknown = await c.req.json().catch(() => null)
  return typeof body === 'object' && body ? (body as Record<string, unknown>) : null
}

const isJson = (c: ClientContext) => c.req.header('Content-Type')?.startsWith('application/json')

type Parsed = { data: ClientData; allowDuplicate: boolean } | { error: string }

function parseClient(body: Record<string, unknown> | null): Parsed {
  if (!body) return { error: 'invalid_request' }
  const { name, phone, notes = '', allowDuplicate } = body
  if (typeof notes !== 'string') return { error: 'invalid_request' }
  if (typeof name !== 'string' || !name.trim()) return { error: 'invalid_name' }
  const normalized = typeof phone === 'string' ? normalizePhone(phone) : null
  if (!normalized) return { error: 'invalid_phone' }
  return {
    data: { name: name.trim(), phone: normalized, notes: notes.trim() },
    allowDuplicate: allowDuplicate === true,
  }
}

export const clients = new Hono<{ Bindings: ApiEnv }>()

// A studio has few clients: filtering here allows searching without accents.
clients.get('/', async (c) => {
  const query = c.req.query('q')?.trim() ?? ''
  const all = await allClients(c.env)
  return c.json(all.filter((client) => !client.archived && matchesClient(client, query)))
})

clients.get('/:id', async (c) => {
  const client = await findClient(c.env, c.req.param('id'))
  return client ? c.json(client) : c.json({ error: 'not_found' }, 404)
})

clients.post('/', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const parsed = parseClient(await readJson(c))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const { data, allowDuplicate } = parsed

  if (!allowDuplicate) {
    const matches = (await allClients(c.env)).filter((other) => other.phone === data.phone)
    if (matches.length > 0) return c.json({ error: 'duplicate_phone', matches }, 409)
  }
  const id = crypto.randomUUID()
  await c.env.DB.prepare(
    'INSERT INTO clients (id, name, phone, notes, created_at) VALUES (?, ?, ?, ?, ?)',
  )
    .bind(id, data.name, data.phone, data.notes, new Date().toISOString())
    .run()
  return c.json<Client>({ id, ...data, archived: false }, 201)
})

clients.put('/:id', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const client = await findClient(c.env, c.req.param('id'))
  if (!client) return c.json({ error: 'not_found' }, 404)
  const parsed = parseClient(await readJson(c))
  if ('error' in parsed) return c.json({ error: parsed.error }, 400)
  const { data, allowDuplicate } = parsed

  if (!allowDuplicate && data.phone !== client.phone) {
    const matches = (await allClients(c.env)).filter(
      (other) => other.id !== client.id && other.phone === data.phone,
    )
    if (matches.length > 0) return c.json({ error: 'duplicate_phone', matches }, 409)
  }
  await c.env.DB.prepare('UPDATE clients SET name = ?, phone = ?, notes = ? WHERE id = ?')
    .bind(data.name, data.phone, data.notes, client.id)
    .run()
  return c.json<Client>({ ...client, ...data })
})

clients.put('/:id/archived', async (c) => {
  if (!isJson(c)) return c.json({ error: 'unsupported_format' }, 415)
  const { archived } = (await readJson(c)) ?? {}
  if (typeof archived !== 'boolean') return c.json({ error: 'invalid_request' }, 400)
  const client = await findClient(c.env, c.req.param('id'))
  if (!client) return c.json({ error: 'not_found' }, 404)
  await c.env.DB.prepare('UPDATE clients SET archived = ? WHERE id = ?')
    .bind(archived ? 1 : 0, client.id)
    .run()
  return c.json<Client>({ ...client, archived })
})
