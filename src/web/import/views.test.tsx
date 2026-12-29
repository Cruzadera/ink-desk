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
      onLink={() => {}}
    />,
  )

describe('calendar import preview', () => {
  it('is opened from the settings', () => {
    expect(matchRoute('/settings/import')).toBe('calendar-import')
  })

  it.each<[State, string]>([
    [{ kind: 'incomplete', missing: ['name'] }, 'Falta el nombre.'],
    [{ kind: 'incomplete', missing: ['phone'] }, 'El teléfono no es válido: corrígelo o bórralo.'],
  ])('says what is wrong and does not let it be ticked', (state, message) => {
    const markup = view(state)

    expect(markup).toContain(message)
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

  const ready = { kind: 'ready', sameStart: [], sharedPhone: [] } as const

  it('asks for the phone as optional', () => {
    expect(view({ ...ready, sameStart: [], sharedPhone: [] })).toContain('Teléfono (opcional)')
  })

  it.each([
    ['+34600112233', 'Se añadirá al cliente que ya existe: Lucía Pérez (+34600112233).'],
    ['', 'Se añadirá al cliente que ya existe: Lucía Pérez (sin teléfono).'],
  ])('says which client with phone "%s" an entry joins', (phone, message) => {
    const markup = view({
      ...ready,
      sameStart: [],
      sharedPhone: [],
      namesake: { kind: 'existing', name: 'Lucía Pérez', phone },
    })

    expect(markup).toContain(message)
    expect(markup).toContain('checked=""')
  })

  it('says which entries of the file share a new client', () => {
    const markup = view({
      ...ready,
      sameStart: [],
      sharedPhone: [],
      namesake: { kind: 'file', name: 'Lucía' },
    })

    expect(markup).toContain('Irá al mismo cliente que las demás citas de Lucía de este archivo.')
    expect(markup).toContain('checked=""')
  })

  it('leaves unticked an entry whose name several clients have', () => {
    const markup = view({
      ...ready,
      sameStart: [],
      sharedPhone: [],
      namesake: { kind: 'several', name: 'Lucía' },
    })

    expect(markup).toContain('Hay varios clientes con el nombre Lucía.')
    expect(markup).not.toContain('checked=""')
  })

  const matched: State = {
    kind: 'ready',
    sameStart: [],
    sharedPhone: [],
    matches: [{ id: 'angel', name: 'Ángel Pérez Salas', phone: '+34699000111' }],
  }

  it('offers the matching clients and waits for a choice', () => {
    const markup = view(matched, { name: 'angel' })

    expect(markup).toContain('<option value="" selected="">Cliente nuevo</option>')
    expect(markup).toContain('<option value="angel">Ángel Pérez Salas (+34699000111)</option>')
    expect(markup).toContain('Puede ser un cliente que ya existe.')
    expect(markup).not.toContain('checked=""')
  })

  it('takes the name and phone from the linked client', () => {
    const markup = view(matched, { name: 'angel', link: 'angel' })

    expect(markup).toContain('<option value="angel" selected="">')
    expect(markup).not.toContain('Puede ser un cliente que ya existe.')
    expect(markup).toContain('checked=""')
    expect(markup.match(/<input[^>]*disabled=""/g)).toHaveLength(2)
  })

  it('shows why an event cannot be imported', () => {
    const markup = view({ kind: 'skipped', reason: 'all-day' }, { time: '' })

    expect(markup).toContain('No tiene hora: añádela a mano.')
    expect(markup).toContain('11/01/2027')
  })
})
