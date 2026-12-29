import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import type { ApiEnv } from '../src/api/access.ts'
import { app } from '../src/api/app.ts'
import { VARIANTS } from '../src/shared/images.ts'
import { exportPackage, restorePackage, type Environment, type Manifest } from './portability.ts'

const READY = '11111111-1111-4111-8111-111111111111'
const PENDING = '22222222-2222-4222-8222-222222222222'
const SECRET = 'fictitious-secret-value'

const jpeg = (size: number) => {
  const bytes = new Uint8Array(size).fill(7)
  bytes.set([0xff, 0xd8, 0xff])
  return bytes
}
const files = { original: jpeg(64), view: jpeg(32), thumbnail: jpeg(16) }

let root: string
let source: Environment
let packageDir: string

// An environment is a directory with its own configuration and local D1 and R2 state.
async function environment(name: string): Promise<Environment> {
  const dir = join(root, name)
  await mkdir(dir)
  await cp('wrangler.jsonc', join(dir, 'wrangler.jsonc'))
  return { config: join(dir, 'wrangler.jsonc'), remote: false }
}

// Talks to an environment through the same local emulation wrangler uses.
async function withApp<T>(
  target: Environment,
  use: (env: ApiEnv, api: (path: string, init?: RequestInit) => Promise<Response>) => Promise<T>,
): Promise<T> {
  const platform = await getPlatformProxy<ApiEnv>({
    configPath: target.config,
    persist: { path: join(target.config, '..', '.wrangler/state/v3') },
    envFiles: [],
  })
  const env: ApiEnv = { ...platform.env, APP_ENV: 'local' }
  try {
    return await use(env, async (path, init) =>
      app.request(`http://localhost/api/images${path}`, init, env),
    )
  } finally {
    await platform.dispose()
  }
}

const statements = (sql: string) =>
  sql
    .replace(/^--.*$/gm, '')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean)

async function seed(target: Environment) {
  await withApp(target, async (env, api) => {
    // A fictitious related table stands in for the entities that arrive later.
    const sql = `${await readFile('migrations/0001_images.sql', 'utf8')}
      ${await readFile('migrations/0002_clients.sql', 'utf8')}
      ${await readFile('migrations/0003_projects.sql', 'utf8')}
      ${await readFile('migrations/0004_appointments.sql', 'utf8')}
      ${await readFile('migrations/0005_sessions.sql', 'utf8')}
      ${await readFile('migrations/0006_multi_session.sql', 'utf8')}
      CREATE TABLE client_images (client_id TEXT NOT NULL REFERENCES clients(id),
        image_id TEXT NOT NULL REFERENCES images(id));`
    for (const statement of statements(sql)) await env.DB.prepare(statement).run()

    for (const id of [READY, PENDING]) {
      await api('', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          kind: 'reference',
          format: 'image/jpeg',
          sizes: { original: 64, view: 32, thumbnail: 16 },
        }),
      })
    }
    for (const variant of VARIANTS) {
      await api(`/${READY}/${variant}`, { method: 'PUT', body: files[variant] })
    }
    await api(`/${READY}/complete`, { method: 'POST' })
    // An abandoned upload: only one of its files arrived.
    await api(`/${PENDING}/view`, { method: 'PUT', body: files.view })

    await env.DB.prepare('INSERT INTO clients VALUES (?, ?, ?, ?, ?, ?)')
      .bind('client-1', 'Lucía', '+34600112233', "It's fictitious;\nsecond line", 1, '2026-12-28')
      .run()
    await env.DB.prepare('INSERT INTO client_images VALUES (?, ?)').bind('client-1', READY).run()
    await env.DB.prepare(
      `INSERT INTO projects (id, client_id, notes, final_image_id, created_at)
       VALUES ('project-1', 'client-1', 'Fictitious', ?, '2026-12-28')`,
    )
      .bind(READY)
      .run()
    await env.DB.prepare("INSERT INTO project_images VALUES (?, 'project-1')").bind(READY).run()
    await env.DB.prepare(
      `INSERT INTO appointments (id, project_id, starts_at, price_cents, created_at)
       VALUES ('appointment-1', 'project-1', '2027-01-04T16:00:00.000Z', 8050, '2026-12-28')`,
    ).run()
    await env.DB.prepare("UPDATE appointments SET notes = 'Outline done', version = 3").run()
    await env.DB.prepare("INSERT INTO appointment_images VALUES (?, 'appointment-1')")
      .bind(READY)
      .run()
  })
}

const manifestOf = async (dir: string) =>
  JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8')) as Manifest

const tableNames = (target: Environment) =>
  withApp(target, async (env) => {
    const { results } = await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('images', 'clients')",
    ).all<{ name: string }>()
    return results.map((row) => row.name)
  })

/** A copy of the good package that a test can damage. */
async function damaged(name: string, damage: (dir: string) => Promise<void>) {
  const dir = join(root, name)
  await cp(packageDir, dir, { recursive: true })
  await damage(dir)
  return dir
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'inkdesk-portability-'))
  source = await environment('source')
  await writeFile(join(root, 'source', '.dev.vars'), `ACCESS_AUD=${SECRET}\n`)
  await seed(source)
  packageDir = join(root, 'package')
  await exportPackage(packageDir, source)
}, 120_000)

afterAll(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('export', () => {
  it('writes a versioned manifest with a checksum for the dump and every stored file', async () => {
    const manifest = await manifestOf(packageDir)

    expect(manifest.format).toBe('inkdesk-export')
    expect(manifest.version).toBe(1)
    expect(manifest.database.tables).toMatchObject({
      images: 2,
      clients: 1,
      client_images: 1,
      projects: 1,
      project_images: 1,
      appointments: 1,
      appointment_images: 1,
    })
    expect(manifest.files.map((file) => file.key)).toEqual([
      `images/${READY}/original`,
      `images/${READY}/thumbnail`,
      `images/${READY}/view`,
      `images/${PENDING}/view`,
    ])
    for (const file of [...manifest.files, { ...manifest.database, key: undefined }]) {
      const path = file.key ? join(packageDir, 'files', file.key) : join(packageDir, 'database.sql')
      const content = await readFile(path)
      expect(file.sha256).toBe(createHash('sha256').update(content).digest('hex'))
      expect(file.bytes).toBe(content.length)
    }
  })

  it('leaves secrets out of the package', async () => {
    for (const entry of await readdir(packageDir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      expect(await readFile(join(entry.parentPath, entry.name), 'utf8')).not.toContain(SECRET)
    }
  })

  it('keeps a native SQL dump that plain SQLite can load with its relationships', async () => {
    const database = new DatabaseSync(':memory:')
    database.exec(await readFile(join(packageDir, 'database.sql'), 'utf8'))

    const row = database
      .prepare(
        `SELECT c.notes AS note, i.id FROM clients c JOIN client_images ci ON ci.client_id = c.id
         JOIN images i ON i.id = ci.image_id`,
      )
      .get()
    expect(row).toEqual({ note: "It's fictitious;\nsecond line", id: READY })
  })

  it('keeps the package readable only by its owner, even in an existing directory', async () => {
    const dir = join(root, 'open-directory')
    await mkdir(dir, { mode: 0o755 })
    // A permissive mask, so the test does not depend on the one of this computer.
    const mask = process.umask(0o022)

    await exportPackage(dir, source).finally(() => process.umask(mask))

    expect((await stat(dir)).mode & 0o777).toBe(0o700)
    for (const file of ['database.sql', 'manifest.json']) {
      expect((await stat(join(dir, file))).mode & 0o777).toBe(0o600)
    }
  }, 60_000)

  it('refuses data that could not be restored', async () => {
    const unordered = await environment('unordered')
    await seed(unordered)
    await withApp(unordered, async (env) => {
      // A child table created before its parent: the dump cannot be loaded back.
      for (const sql of [
        'CREATE TABLE child (parent_id TEXT REFERENCES parent(id))',
        'CREATE TABLE parent (id TEXT PRIMARY KEY)',
        "INSERT INTO parent VALUES ('p')",
        "INSERT INTO child VALUES ('p')",
      ]) {
        await env.DB.prepare(sql).run()
      }
    })

    await expect(exportPackage(join(root, 'unordered-package'), unordered)).rejects.toThrow(
      'cannot be restored',
    )
  }, 60_000)

  it('refuses to write over an existing package', async () => {
    await expect(exportPackage(packageDir, source)).rejects.toThrow('is not empty')
  })

  it('fails when a stored image has lost a file', async () => {
    const broken = await environment('broken')
    await seed(broken)
    await withApp(broken, async (env) => {
      const bucket = env.FILES as unknown as { delete(key: string): Promise<void> }
      await bucket.delete(`images/${READY}/view`)
    })

    await expect(exportPackage(join(root, 'broken-package'), broken)).rejects.toThrow(
      `images/${READY}/view`,
    )
  }, 60_000)
})

describe('after a deletion', () => {
  it('exports and restores what is left', async () => {
    const used = await environment('after-deletion')
    await seed(used)
    await withApp(used, async (env) => {
      // The stand-in table is not part of the app, which would empty it too.
      await env.DB.prepare('DELETE FROM client_images').run()
      await env.DB.prepare('INSERT INTO clients VALUES (?, ?, ?, ?, ?, ?)')
        .bind('client-2', 'Marta', '', '', 0, '2026-12-28')
        .run()
      const response = await app.request(
        'http://localhost/api/clients/client-1',
        { method: 'DELETE' },
        env,
      )
      expect(response.status).toBe(204)
    })
    const directory = join(root, 'after-deletion-package')

    const manifest = await exportPackage(directory, used)
    const clean = await environment('restored-after-deletion')
    await restorePackage(directory, clean)

    expect(manifest.database.tables).toMatchObject({
      clients: 1,
      projects: 0,
      appointments: 0,
      // The upload that belonged to no tattoo is nobody's to delete.
      images: 1,
    })
    expect(manifest.files.map((file) => file.key)).toEqual([`images/${PENDING}/view`])
    await withApp(clean, async (env) => {
      const clients = await app.request('http://localhost/api/clients', {}, env)
      expect(await clients.json()).toMatchObject([{ name: 'Marta', phone: '' }])
    })
  }, 90_000)
})

describe('restore', () => {
  it('recovers data and images in a clean environment, identical to the source', async () => {
    const clean = await environment('clean')
    await restorePackage(packageDir, clean)

    await withApp(clean, async (_env, api) => {
      expect(await (await api('')).json()).toMatchObject([{ id: READY }])
      const project = await app.request('http://localhost/api/projects/project-1', {}, _env)
      expect(await project.json()).toMatchObject({ notes: 'Fictitious', finalImageId: READY })
      const attached = await app.request('http://localhost/api/projects/project-1/images', {}, _env)
      expect(await attached.json()).toMatchObject([{ id: READY }])
      const booked = await app.request('http://localhost/api/appointments/appointment-1', {}, _env)
      expect(await booked.json()).toMatchObject({
        projectId: 'project-1',
        startsAt: '2027-01-04T16:00:00.000Z',
        priceCents: 8050,
        notes: 'Outline done',
        version: 3,
      })
      expect(await (await api('')).json()).toMatchObject([{ appointmentId: 'appointment-1' }])
      for (const variant of VARIANTS) {
        const restored = await (await api(`/${READY}/${variant}`)).arrayBuffer()
        expect(new Uint8Array(restored)).toEqual(files[variant])
      }
    })

    const again = join(root, 'package-after')
    await exportPackage(again, clean)
    const before = await manifestOf(packageDir)
    const after = await manifestOf(again)
    expect(after.database).toEqual(before.database)
    expect(after.files).toEqual(before.files)
  }, 60_000)

  it.each([
    [
      'a changed file',
      'checksum',
      (dir: string) => writeFile(join(dir, 'files', `images/${READY}/view`), jpeg(33)),
    ],
    [
      'a changed dump',
      'checksum',
      (dir: string) => writeFile(join(dir, 'database.sql'), 'DROP TABLE images;'),
    ],
    [
      'an unknown version',
      'version',
      async (dir: string) => {
        const manifest = { ...(await manifestOf(dir)), version: 2 }
        await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
      },
    ],
    [
      'a file missing from the manifest',
      'does not list',
      async (dir: string) => {
        const manifest = await manifestOf(dir)
        manifest.files.shift()
        await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
      },
    ],
    [
      'a file no image uses',
      'unused file',
      async (dir: string) => {
        const manifest = await manifestOf(dir)
        const key = 'images/unused/view'
        await mkdir(join(dir, 'files', 'images/unused'))
        await cp(join(dir, 'files', manifest.files[0].key), join(dir, 'files', key))
        manifest.files.push({ ...manifest.files[0], key })
        await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
      },
    ],
    [
      'a file key outside the package',
      'unsafe file key',
      async (dir: string) => {
        const manifest = await manifestOf(dir)
        manifest.files[0].key = 'images/../../manifest.json'
        await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
      },
    ],
  ])(
    'refuses a package with %s before writing anything',
    async (name, message, damage) => {
      const target = await environment(`target ${name}`)
      const dir = await damaged(`damaged ${name}`, damage)

      await expect(restorePackage(dir, target)).rejects.toThrow(message)
      expect(await tableNames(target)).toEqual([])
    },
    60_000,
  )

  // A package can come from anywhere: its SQL must never reach the computer that restores it.
  it.each([
    ['ATTACH', (file: string) => `ATTACH DATABASE '${file}' AS other; CREATE TABLE other.t (x);`],
    ['VACUUM INTO', (file: string) => `VACUUM INTO '${file}';`],
  ])(
    'refuses a dump that uses %s, without creating files',
    async (name, statement) => {
      const outside = join(root, `outside ${name}`)
      const target = await environment(`hostile ${name}`)
      const dir = await damaged(`hostile package ${name}`, async (dir) => {
        const path = join(dir, 'database.sql')
        const sql = Buffer.from(`${await readFile(path, 'utf8')};\n${statement(outside)}`)
        await writeFile(path, sql)
        const manifest = await manifestOf(dir)
        manifest.database.bytes = sql.length
        manifest.database.sha256 = createHash('sha256').update(sql).digest('hex')
        await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest))
      })

      await expect(restorePackage(dir, target)).rejects.toThrow('cannot be restored')

      await expect(stat(outside)).rejects.toThrow('ENOENT')
      expect(await tableNames(target)).toEqual([])
    },
    60_000,
  )

  it('refuses a database that already has tables', async () => {
    await expect(restorePackage(packageDir, source)).rejects.toThrow('not empty')
  }, 60_000)

  it('never replaces a different file that is already stored', async () => {
    const target = await environment('occupied')
    const key = `images/${READY}/view`
    await withApp(target, async (env) => {
      await env.FILES.put(key, jpeg(8).buffer)
    })

    await expect(restorePackage(packageDir, target)).rejects.toThrow(key)

    expect(await tableNames(target)).toEqual([])
    const stored = await withApp(target, async (env) => (await env.FILES.get(key))!.arrayBuffer())
    expect(new Uint8Array(stored)).toEqual(jpeg(8))
  }, 60_000)
})
