import { useState } from 'react'
import { applyTheme, readTheme, saveTheme, THEMES, type Theme } from './theme'

const LABELS: Record<Theme, string> = { auto: 'Automático', light: 'Claro', dark: 'Oscuro' }

export function ThemePicker() {
  const [theme, setTheme] = useState(() => readTheme())

  function choose(next: Theme) {
    setTheme(next)
    saveTheme(next)
    applyTheme(next, document.documentElement)
  }

  return (
    <fieldset className="themes">
      <legend>Apariencia</legend>
      {THEMES.map((value) => (
        <label key={value}>
          <input
            type="radio"
            name="theme"
            value={value}
            checked={theme === value}
            onChange={() => choose(value)}
          />
          <span>{LABELS[value]}</span>
        </label>
      ))}
    </fieldset>
  )
}
