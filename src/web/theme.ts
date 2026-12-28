export const THEMES = ['auto', 'light', 'dark'] as const
export type Theme = (typeof THEMES)[number]

const KEY = 'inkdesk-theme'

type ThemeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

// The default is read inside the try blocks: a device that blocks storage throws on access.
export function readTheme(storage?: ThemeStorage): Theme {
  try {
    const stored = (storage ?? localStorage).getItem(KEY)
    return stored === 'light' || stored === 'dark' ? stored : 'auto'
  } catch {
    return 'auto'
  }
}

export function saveTheme(theme: Theme, storage?: ThemeStorage) {
  try {
    const target = storage ?? localStorage
    if (theme === 'auto') target.removeItem(KEY)
    else target.setItem(KEY, theme)
  } catch {
    // The choice still applies until the app is closed.
  }
}

/** Without the attribute the styles follow the device. */
export function applyTheme(theme: Theme, root: { dataset: { theme?: string } }) {
  if (theme === 'auto') delete root.dataset.theme
  else root.dataset.theme = theme
  syncBrowserColor(theme)
}

// The browser bar has one meta tag per device scheme; a forced theme overrides both.
function syncBrowserColor(theme: Theme) {
  if (typeof document === 'undefined') return
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    const scheme = theme === 'auto' ? (meta.media.includes('dark') ? 'dark' : 'light') : theme
    meta.content = scheme === 'dark' ? '#121210' : '#faf6ea'
  }
}
