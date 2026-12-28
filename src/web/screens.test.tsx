import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ClientList, ClientRecord } from './clients/views'
import { ProjectList, ProjectRecord } from './projects/views'
import { matchRoute } from './routes'
import { Screen, type PlaceholderName } from './screens'

const client = {
  id: 'example',
  name: 'Cliente',
  phone: '+34600112233',
  notes: '',
  archived: false,
}

const project = {
  id: 'example',
  clientId: 'example',
  description: '',
  bodyArea: '',
  size: '',
  style: '',
  notes: '',
  status: 'pending' as const,
  finalImageId: null,
}

// The client screens load their data, so their views are rendered with a fictitious client.
function view(path: string) {
  const name = matchRoute(path) as PlaceholderName | 'client-search' | 'client' | 'project'
  if (name === 'client-search') return <ClientList clients={[client]} />
  if (name === 'client') return <ClientRecord client={client} onArchive={() => {}} />
  if (name === 'project') return <ProjectRecord project={project} />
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
      ['/', '/clients', '/clients/example', '/clients/example/projects/new'],
    ],
    ['the next session is moved', ['/', '/appointments/example', '/appointments/new']],
    ['the next session of a tattoo is scheduled', ['/projects/example', '/appointments/new']],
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

it('recognises a listed client by their design, or by their initials without one', () => {
  const list = (coverImageId: string | null) =>
    renderToStaticMarkup(
      <ClientList clients={[{ ...client, name: 'Lucía Romero', projectCount: 1, coverImageId }]} />,
    )

  expect(list('image-1')).toContain('src="/api/images/image-1/thumbnail"')
  expect(list('image-1')).toContain('1 tatuaje<')
  expect(list(null)).not.toContain('<img')
  expect(list(null)).toContain('>LR<')
})

it('shows a listed tattoo with its image or a placeholder, and names its status', () => {
  const list = (coverImageId: string | null) =>
    renderToStaticMarkup(<ProjectList projects={[{ ...project, coverImageId }]} />)

  expect(list('image-1')).toContain('src="/api/images/image-1/thumbnail"')
  expect(list(null)).not.toContain('<img')
  expect(list(null)).toContain('class="thumb empty"')
  expect(list(null)).toMatch(/class="status pending">Pendiente</)
})
