import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ClientList, ClientRecord } from './clients/views'
import { matchRoute } from './routes'
import { Screen, type PlaceholderName } from './screens'

const client = {
  id: 'example',
  name: 'Cliente',
  phone: '+34600112233',
  notes: '',
  archived: false,
}

// The client screens load their data, so their views are rendered with a fictitious client.
function view(path: string) {
  const name = matchRoute(path) as PlaceholderName | 'client-search' | 'client'
  if (name === 'client-search') return <ClientList clients={[client]} />
  if (name === 'client') return <ClientRecord client={client} onArchive={() => {}} />
  return <Screen name={name} />
}

const links = (path: string) => {
  const markup = renderToStaticMarkup(view(path))
  return [...markup.matchAll(/href="([^"]+)"/g)].map((match) => match[1])
}

// The paths of docs/validation.md, walked through the links of each placeholder.
describe('validation scenarios', () => {
  it.each([
    ['a new client gets an appointment', ['/', '/appointments/new', '/']],
    [
      'a returning client wants another tattoo',
      ['/', '/clients', '/clients/example', '/appointments/new'],
    ],
    [
      'the next session is prepared and moved',
      [
        '/',
        '/appointments/example',
        '/projects/example',
        '/appointments/example',
        '/appointments/new',
      ],
    ],
  ])('%s', (_, path) => {
    path.slice(1).forEach((next, index) => expect(links(path[index]!)).toContain(next))
  })
})

it('shows the studio logo on the main screen', () => {
  expect(renderToStaticMarkup(<Screen name="agenda" />)).toContain('alt="Leptattoo Studio"')
})

it('offers the WhatsApp chat of a client only with a valid phone', () => {
  const record = (phone: string) =>
    renderToStaticMarkup(<ClientRecord client={{ ...client, phone }} onArchive={() => {}} />)

  expect(record('+34600112233')).toContain('href="https://wa.me/34600112233"')
  expect(record('12345')).not.toContain('wa.me')
  expect(record('12345')).toContain('El teléfono no es válido para WhatsApp.')
})
