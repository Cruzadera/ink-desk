import { expect, it, vi } from 'vitest'
import { saveEntries } from './api'
import { CalendarImport } from './CalendarImport'
import { ImportPreview } from './views'

// The component is called as a function, with its state kept here between calls.
const state = vi.hoisted(() => ({ values: [] as unknown[], next: 0 }))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useState: (initial: unknown) => {
    const at = state.next++
    if (!(at in state.values)) state.values[at] = initial
    const set = (value: unknown) => {
      state.values[at] = typeof value === 'function' ? value(state.values[at]) : value
    }
    return [state.values[at], set]
  },
}))
vi.mock('./api', () => ({
  loadExisting: vi.fn(async () => ({ kind: 'loaded', value: { clients: [], appointments: [] } })),
  saveEntries: vi.fn(async () => []),
}))

/* eslint-disable @typescript-eslint/no-explicit-any */
/** The first element of that type in what the component returned. */
function find(node: any, type: string | object): any {
  if (Array.isArray(node)) return node.map((child) => find(child, type)).find(Boolean)
  if (!node?.props) return undefined
  return node.type === type ? node : find(node.props.children, type)
}

const render = (type: string | object) => {
  state.next = 0
  return find(CalendarImport(), type)
}

const event = (uid: string, start: string) =>
  `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTART:${start}\r\nSUMMARY:Tattoo\r\nEND:VEVENT`

it('keeps the entries apart when Importar is pressed again', async () => {
  const events = [event('1', '20270104T100000'), event('2', '20270111T100000')]
  const text = `BEGIN:VCALENDAR\r\n${events.join('\r\n')}\r\nEND:VCALENDAR`
  await render('input').props.onChange({
    target: { files: [new File([text], 'c.ics')], value: '' },
  })
  for (const { id } of render(ImportPreview).props.drafts) {
    const change = { name: 'Lucía', phone: '600112233', description: 'Dragón' }
    render(ImportPreview).props.onEdit(id, change)
  }
  const preview = render(ImportPreview).props
  preview.onSeparate(preview.states[0].sharedTattoo.key, true)

  for (const press of [0, 1]) {
    render('button').props.onClick()
    await vi.waitFor(() => expect(render('button').props.disabled).toBe(false))
    const entries = vi.mocked(saveEntries).mock.calls[press]![0]
    expect(entries.map((entry) => entry.saveAs)).toEqual(['separate', 'separate'])
  }
})
