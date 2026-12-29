import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Layout } from './Layout'
import { ThemePicker } from './ThemePicker'
import { applyTheme, readTheme, saveTheme } from './theme'

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
}

const blocked = {
  getItem: (): string | null => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
}

describe('theme', () => {
  it('follows the device until a theme is chosen', () => {
    expect(readTheme(memoryStorage())).toBe('auto')
    expect(readTheme(memoryStorage({ 'inkdesk-theme': 'sepia' }))).toBe('auto')
    expect(readTheme(blocked)).toBe('auto')
  })

  it.each(['light', 'dark'] as const)('remembers the %s theme', (theme) => {
    const storage = memoryStorage()

    saveTheme(theme, storage)

    expect(readTheme(storage)).toBe(theme)
  })

  it('forgets the choice when going back to automatic', () => {
    const storage = memoryStorage({ 'inkdesk-theme': 'dark' })

    saveTheme('auto', storage)

    expect(storage.getItem('inkdesk-theme')).toBeNull()
  })

  it('does not fail when the device blocks storage', () => {
    expect(() => saveTheme('dark', blocked)).not.toThrow()
  })

  it('forces a chosen theme and releases it on automatic', () => {
    const root: { dataset: { theme?: string } } = { dataset: {} }

    applyTheme('dark', root)
    expect(root.dataset.theme).toBe('dark')

    applyTheme('auto', root)
    expect('theme' in root.dataset).toBe(false)
  })

  it('offers the three themes, automatic selected by default', () => {
    const markup = renderToStaticMarkup(<ThemePicker />)

    expect(markup).toContain('Automático')
    expect(markup).toContain('Claro')
    expect(markup).toContain('Oscuro')
    expect(markup).toMatch(/<input[^>]*checked=""[^>]*value="auto"/)
  })
})

describe('navigation', () => {
  it('heads the navigation with the logo, then an icon and a label for every section', () => {
    const markup = renderToStaticMarkup(<Layout screen="agenda">content</Layout>)

    expect(markup.match(/<svg[^>]*aria-hidden="true"/g)).toHaveLength(4)
    expect(markup).toContain('alt="Leptattoo Studio"')
    for (const label of ['Agenda', 'Clientes', 'Ingresos', 'Ajustes']) {
      expect(markup).toContain(`<span>${label}</span>`)
    }
  })
})
