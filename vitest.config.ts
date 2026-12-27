import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts so tests run on plain Node, without the Workers plugin.
export default defineConfig({
  test: { environment: 'node', include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'] },
})
