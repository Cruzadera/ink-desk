import { parseArgs } from 'node:util'
import { exportPackage, restorePackage } from './portability.ts'

const USAGE = `Usage:
  npm run export -- <directory> [--remote] [--env production] [--config wrangler.jsonc]
  npm run restore -- <directory> [--remote] [--env production] [--config wrangler.jsonc]`

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      config: { type: 'string', default: 'wrangler.jsonc' },
      env: { type: 'string' },
      remote: { type: 'boolean', default: false },
    },
  })
  const [command, directory, ...rest] = positionals
  const action =
    command === 'export' ? exportPackage : command === 'restore' ? restorePackage : null
  if (!action || !directory || rest.length > 0) throw new Error(USAGE)

  const manifest = await action(directory, values)
  const rows = Object.values(manifest.database.tables).reduce((total, count) => total + count, 0)
  const tables = Object.keys(manifest.database.tables).length
  console.log(
    `${command === 'export' ? 'Exported' : 'Restored'} ${rows} rows in ${tables} tables and ${manifest.files.length} files: ${directory}`,
  )
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
}
