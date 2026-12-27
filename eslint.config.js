import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig(
  globalIgnores(['dist', '.wrangler']),
  js.configs.recommended,
  tseslint.configs.recommended,
  { files: ['src/web/**/*.{ts,tsx}'], ...reactHooks.configs.flat.recommended },
  {
    // Domain code must not depend on a provider or a framework.
    files: ['src/shared/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'hono',
                '@hono/*',
                'react',
                'react-*',
                'vite',
                '@cloudflare/*',
                'cloudflare:*',
              ],
              message: 'src/shared holds provider-independent domain code.',
            },
            {
              group: ['**/api', '**/api/*', '**/web', '**/web/*'],
              message: 'src/shared cannot depend on an app layer.',
            },
          ],
        },
      ],
    },
  },
  prettier,
)
