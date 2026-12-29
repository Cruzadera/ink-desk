import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { matchRoute } from '../routes'
import type { Draft, State } from './plan'
import { ImportPreview } from './views'

const draft: Draft = {
  id: 'one',
  key: 'one',
  name: 'Lucía',
  phone: '',
  description: '',
  date: '2027-01-11',
  time: '17:00',
  skipped: null,
}

const view = (state: State, change: Partial<Draft> = {}) =>
  renderToStaticMarkup(
    <ImportPreview
      drafts={[{ ...draft, ...change }]}
      states={[state]}
      order={[0]}
      choices={{}}
      onEdit={() => {}}
      onTick={() => {}}
    />,
  )

describe('calendar import preview', () => {
  it('is opened from the settings', () => {
    expect(matchRoute('/settings/import')).toBe('calendar-import')
  })

  it('says what is missing and does not let it be ticked', () => {
    const markup = view({ kind: 'incomplete', missing: ['phone'] })

    expect(markup).toContain('Falta un teléfono válido.')
    expect(markup).toMatch(/type="checkbox" disabled=""/)
  })

  it.each<State>([
    { kind: 'ready', sameStart: ['Nora'], sharedPhone: [] },
    { kind: 'ready', sameStart: [], sharedPhone: ['Vera'] },
  ])('leaves an entry with a warning unticked', (state) => {
    const markup = view(state)

    expect(markup).toMatch(/Nora|Vera/)
    expect(markup).not.toContain('checked=""')
  })

  it('ticks an entry without warnings', () => {
    expect(view({ kind: 'ready', sameStart: [], sharedPhone: [] })).toContain('checked=""')
  })

  it('shows why an event cannot be imported', () => {
    const markup = view({ kind: 'skipped', reason: 'all-day' }, { time: '' })

    expect(markup).toContain('No tiene hora: añádela a mano.')
    expect(markup).toContain('11/01/2027')
  })
})
