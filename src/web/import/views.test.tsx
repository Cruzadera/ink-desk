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
  tattoo: true,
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

  it('leaves unticked an entry that does not say it is a tattoo, until it is ticked', () => {
    const markup = view({ kind: 'ready', sameStart: [], sharedPhone: [] }, { tattoo: false })

    expect(markup).toContain('No dice que sea un tatuaje. Marca la casilla para importarla.')
    expect(markup).not.toContain('checked=""')
    expect(markup).not.toContain('disabled=""')
  })

  it('shows who a reservation left out was for', () => {
    const markup = view(
      { kind: 'skipped', reason: 'reservation' },
      { name: 'Reservation', description: 'Vera', tattoo: false },
    )

    expect(markup).toContain('Reservation · Vera')
    expect(markup).toContain('Dice «reservation»: no se importa.')
  })

  it('shows why an event cannot be imported', () => {
    const markup = view({ kind: 'skipped', reason: 'all-day' }, { time: '' })

    expect(markup).toContain('No tiene hora: añádela a mano.')
    expect(markup).toContain('11/01/2027')
  })
})
