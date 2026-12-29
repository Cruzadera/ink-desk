import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { matchRoute } from '../routes'
import { grouped, type Draft, type State } from './plan'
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
      separate={{}}
      onEdit={() => {}}
      onSettle={() => {}}
      onTick={() => {}}
      onSeparate={() => {}}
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

  it('shows together the entries of one tattoo, with the choice for them', () => {
    const tattoo = { key: 'swallow', stored: false }
    const drafts = ['one', 'two', 'three'].map((id) => ({
      ...draft,
      id,
      description: id === 'two' ? 'Rosa' : 'Golondrina',
    }))
    const markup = renderToStaticMarkup(
      <ImportPreview
        drafts={drafts}
        states={[
          { kind: 'ready', sameStart: [], sharedPhone: [], sharedTattoo: tattoo },
          ready as unknown as State,
          { kind: 'ready', sameStart: [], sharedPhone: [], sharedTattoo: tattoo },
        ]}
        order={grouped([0, 1, 2], [tattoo.key, undefined, tattoo.key])}
        choices={{}}
        separate={{ swallow: true }}
        onEdit={() => {}}
        onSettle={() => {}}
        onTick={() => {}}
        onSeparate={() => {}}
        onLink={() => {}}
      />,
    )

    expect(grouped([0, 1, 2], [tattoo.key, undefined, tattoo.key])).toEqual([0, 2, 1])
    expect(markup.match(/Guardar como/g)).toHaveLength(1)
    expect(markup).toContain('2 citas de este archivo')
    expect(markup).toContain('Sesiones de un tatuaje')
    expect(markup).toMatch(/<option value="separate" selected="">Tatuajes separados/)
    expect(markup.indexOf('Guardar como')).toBeLessThan(markup.indexOf('value="Golondrina"'))
    expect(markup.lastIndexOf('value="Golondrina"')).toBeLessThan(markup.indexOf('value="Rosa"'))
  })

  it('heads a tattoo once, even before its rows are brought together', () => {
    const shared = {
      ...ready,
      sameStart: [],
      sharedPhone: [],
      sharedTattoo: { key: 'a', stored: false },
    }
    const markup = renderToStaticMarkup(
      <ImportPreview
        drafts={['one', 'two', 'three'].map((id) => ({ ...draft, id }))}
        states={[shared, ready as unknown as State, shared]}
        order={[0, 1, 2]}
        choices={{}}
        separate={{}}
        onEdit={() => {}}
        onSettle={() => {}}
        onTick={() => {}}
        onSeparate={() => {}}
        onLink={() => {}}
      />,
    )

    expect(markup.match(/Guardar como/g)).toHaveLength(1)
  })

  it('says when the tattoo is already stored', () => {
    const markup = view({
      kind: 'ready',
      sameStart: [],
      sharedPhone: [],
      sharedTattoo: { key: 'swallow', stored: true },
    })

    expect(markup).toContain('Ya hay un tatuaje así con citas.')
  })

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
