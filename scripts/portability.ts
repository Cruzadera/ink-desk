// Export and restore of the studio data: the native D1 SQL dump, the stored files and a manifest (DT09).
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { unstable_readConfig } from 'wrangler'
import { fileKey, VARIANTS } from '../src/shared/images.ts'
import { r2FromEnv } from './r2.ts'

export interface Environment {
  /** Path to the wrangler configuration. Local state lives next to it, under `.wrangler/`. */
  config: string
  /** Wrangler environment, such as `production`. */
  env?: string
  /** Acts on the Cloudflare account instead of the local emulation. */
  remote: boolean
}

interface Entry {
  bytes: number
  sha256: string
}

export interface Manifest {
  format: 'inkdesk-export'
  version: 1
  createdAt: string
  database: Entry & { tables: Record<string, number> }
  files: (Entry & { key: string })[]
}

interface StoredFile {
  key: string
  /** A completed image must have all its files; an abandoned upload may have only some. */
  required: boolean
  bytes: number
}

const run = promisify(execFile)
const WRANGLER = join(
  dirname(createRequire(import.meta.url).resolve('wrangler/package.json')),
  'bin/wrangler.js',
)
const SAFE_KEY = /^images\/[\w-]+\/(original|view|thumbnail)$/
const USER_TABLES =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name"

const entry = (content: Buffer): Entry => ({
  bytes: content.length,
  sha256: createHash('sha256').update(content).digest('hex'),
})

async function wrangler(target: Environment, args: string[]) {
  const config = resolve(target.config)
  const flags = [target.remote ? '--remote' : '--local', '--config', config]
  if (target.env) flags.push('--env', target.env)
  const { stdout } = await run(process.execPath, [WRANGLER, ...args, ...flags], {
    cwd: dirname(config),
    env: { ...process.env, CI: 'true', WRANGLER_HIDE_BANNER: 'true' },
    maxBuffer: 16 * 1024 * 1024,
  })
  return stdout
}

function bindings(target: Environment) {
  const config = unstable_readConfig({ config: resolve(target.config), env: target.env })
  const bucket = config.r2_buckets.find((entry) => entry.binding === 'FILES')
  if (!bucket?.bucket_name) throw new Error('The configuration has no FILES bucket')
  return { bucket: bucket.bucket_name, jurisdiction: bucket.jurisdiction }
}

/** Object commands for one environment's bucket, going through a temporary file. */
function objects(target: Environment, scratch: string) {
  const { bucket, jurisdiction } = bindings(target)
  const api = target.remote ? r2FromEnv(bucket, jurisdiction) : null
  if (api) {
    return {
      get: (key: string) => api.get(key),
      put: async (key: string, file: string) => api.put(key, await readFile(file)),
    }
  }
  const extra = jurisdiction ? ['--jurisdiction', jurisdiction] : []
  const path = join(scratch, 'object')

  return {
    async get(key: string): Promise<Buffer | null> {
      try {
        await wrangler(target, [
          'r2',
          'object',
          'get',
          `${bucket}/${key}`,
          '--file',
          path,
          ...extra,
        ])
      } catch (error) {
        const { stdout, stderr } = error as { stdout?: string; stderr?: string }
        if (`${stdout}${stderr}`.includes('The specified key does not exist')) return null
        throw error
      }
      return readFile(path)
    },
    async put(key: string, file: string) {
      await wrangler(target, ['r2', 'object', 'put', `${bucket}/${key}`, '--file', file, ...extra])
    },
  }
}

async function query(target: Environment, sql: string) {
  const output = await wrangler(target, ['d1', 'execute', 'DB', '--json', '--command', sql])
  return (JSON.parse(output) as { results: Record<string, string | number>[] }[]).map(
    (statement) => statement.results,
  )
}

/**
 * Loads the dump into a throwaway local D1, to prove it can be restored and to read what it holds.
 * D1 refuses the statements that reach other files, so a hostile dump cannot touch this computer.
 */
async function inspect(dump: string, scratch: string) {
  const directory = await mkdtemp(join(scratch, 'inspect-'))
  const throwaway: Environment = { config: join(directory, 'wrangler.json'), remote: false }
  await writeFile(
    throwaway.config,
    JSON.stringify({
      name: 'inspect',
      compatibility_date: '2026-12-17',
      d1_databases: [{ binding: 'DB', database_name: 'inspect', database_id: 'inspect' }],
    }),
  )
  try {
    await wrangler(throwaway, ['d1', 'execute', 'DB', '--file', resolve(dump)])
  } catch (cause) {
    const { stdout, stderr } = cause as { stdout?: string; stderr?: string }
    throw new Error(`The database dump cannot be restored:\n${stdout}${stderr}`, { cause })
  }

  const [found] = await query(throwaway, USER_TABLES)
  const names = found.map((row) => String(row.name))
  if (!names.includes('images')) {
    throw new Error('The database has no images table: apply the migrations first')
  }
  const counts = names.map(
    (name) => `SELECT COUNT(*) AS total FROM "${name.replaceAll('"', '""')}"`,
  )
  const [images, ...totals] = await query(throwaway, ['SELECT * FROM images', ...counts].join('; '))
  const tables = Object.fromEntries(names.map((name, i) => [name, Number(totals[i][0].total)]))
  return { tables, stored: storedFiles(images) }
}

/** Every file the data points to. A table that stores new files must be added here. */
function storedFiles(images: Record<string, string | number>[]): StoredFile[] {
  return images
    .flatMap((row) =>
      VARIANTS.map((variant) => ({
        key: fileKey(String(row.id), variant),
        required: row.status === 'ready',
        bytes: Number(row[`${variant}_bytes`]),
      })),
    )
    .sort((a, b) => (a.key < b.key ? -1 : 1))
}

async function withScratch<T>(use: (scratch: string) => Promise<T>) {
  const scratch = await mkdtemp(join(tmpdir(), 'inkdesk-'))
  try {
    return await use(scratch)
  } finally {
    await rm(scratch, { recursive: true, force: true })
  }
}

export async function exportPackage(directory: string, source: Environment): Promise<Manifest> {
  // The package holds personal data: only its owner may read it.
  await mkdir(directory, { recursive: true, mode: 0o700 })
  if ((await readdir(directory)).length > 0) throw new Error(`${directory} is not empty`)
  await chmod(directory, 0o700)

  return withScratch(async (scratch) => {
    const dump = join(resolve(directory), 'database.sql')
    await wrangler(source, ['d1', 'export', 'DB', '--output', dump])
    await chmod(dump, 0o600)
    const sql = await readFile(dump)
    const { tables, stored } = await inspect(dump, scratch)

    const bucket = objects(source, scratch)
    const files: Manifest['files'] = []
    for (const { key, required, bytes } of stored) {
      const content = await bucket.get(key)
      if (!content) {
        if (required) throw new Error(`Missing stored file: ${key}`)
        continue
      }
      if (required && content.length !== bytes) {
        throw new Error(`Stored file has the wrong size: ${key}`)
      }
      const path = join(directory, 'files', key)
      await mkdir(dirname(path), { recursive: true, mode: 0o700 })
      await writeFile(path, content, { mode: 0o600 })
      files.push({ key, ...entry(content) })
    }

    const manifest: Manifest = {
      format: 'inkdesk-export',
      version: 1,
      createdAt: new Date().toISOString(),
      database: { ...entry(sql), tables },
      files,
    }
    // Written last: a directory without a manifest is an unfinished export.
    await writeFile(join(directory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, {
      mode: 0o600,
    })
    return manifest
  })
}

/** Checks the whole package before anything is written to the target. */
async function verifyPackage(directory: string, scratch: string): Promise<Manifest> {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8')) as Manifest
  if (manifest.format !== 'inkdesk-export' || manifest.version !== 1) {
    throw new Error(`Unsupported package format or version`)
  }

  const verify = async (path: string, expected: Entry) => {
    const content = await readFile(path)
    const actual = entry(content)
    if (actual.bytes !== expected.bytes || actual.sha256 !== expected.sha256) {
      throw new Error(`Wrong checksum: ${path}`)
    }
    return content
  }

  const dump = join(directory, 'database.sql')
  await verify(dump, manifest.database)
  for (const file of manifest.files) {
    if (!SAFE_KEY.test(file.key)) throw new Error(`Manifest has an unsafe file key: ${file.key}`)
    await verify(join(directory, 'files', file.key), file)
  }

  const { stored } = await inspect(dump, scratch)
  const listed = new Set(manifest.files.map((file) => file.key))
  const missing = stored.find((file) => file.required && !listed.has(file.key))
  if (missing) throw new Error(`The manifest does not list ${missing.key}`)
  const used = new Set(stored.map((file) => file.key))
  const unused = manifest.files.find((file) => !used.has(file.key))
  if (unused) throw new Error(`The manifest lists an unused file: ${unused.key}`)
  return manifest
}

/** Restores into an empty database. Stored files are added, never replaced. */
export async function restorePackage(directory: string, target: Environment): Promise<Manifest> {
  return withScratch(async (scratch) => {
    const manifest = await verifyPackage(directory, scratch)

    const [tables] = await query(target, USER_TABLES)
    if (tables.length > 0) throw new Error('The target database is not empty')

    const bucket = objects(target, scratch)
    const absent: string[] = []
    for (const file of manifest.files) {
      const content = await bucket.get(file.key)
      if (!content) absent.push(file.key)
      else if (entry(content).sha256 !== file.sha256) {
        throw new Error(`The target already stores a different file: ${file.key}`)
      }
    }

    // Files first: if one fails, the database is still empty and the restore can be repeated.
    for (const key of absent) await bucket.put(key, resolve(directory, 'files', key))
    await wrangler(target, ['d1', 'execute', 'DB', '--file', resolve(directory, 'database.sql')])
    return manifest
  })
}
