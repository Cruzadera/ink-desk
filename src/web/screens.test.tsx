import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Appointment } from '../shared/appointments'
import { AgendaView } from './agenda/views'
import { AppointmentRecord, SameStartWarning } from './appointments/views'
import { ClientList, ClientRecord } from './clients/views'
import { ProjectList, ProjectRecord } from './projects/views'
import { matchRoute } from './routes'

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
  const name = matchRoute(path)
  if (name === 'agenda') {
    return <AgendaView date="2027-01-04" today="2027-01-04" appointments={[]} />
  }
  if (name === 'client-search') return <ClientList clients={[client]} />
  if (name === 'client') return <ClientRecord client={client} onArchive={() => {}} />
  if (name === 'project') return <ProjectRecord project={project} />
  return null
}

const links = (path: string) => {
  const markup = renderToStaticMarkup(view(path))
  return [...markup.matchAll(/href="([^"]+)"/g)].map((match) => match[1])
}

// The paths of docs/validation.md, walked through the links of each placeholder.
describe('validation scenarios', () => {
  it.each([
    ['a new client gets an appointment', ['/', '/appointments/new']],
    [
      'a returning client wants another tattoo',
      ['/clients', '/clients/example', '/clients/example/projects/new'],
    ],
    [
      'a client is booked from their record',
      ['/clients/example', '/clients/example/appointments/new'],
    ],
    [
      'the next session of a tattoo is scheduled',
      ['/projects/example', '/projects/example/appointments/new'],
    ],
  ])('%s', (_, path) => {
    path.slice(1).forEach((next, index) => expect(links(path[index]!)).toContain(next))
  })
})

it('shows the studio logo on the main screen', () => {
  expect(renderToStaticMarkup(view('/'))).toContain('alt="Leptattoo Studio"')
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

const appointment = {
  id: 'appointment-1',
  projectId: 'project-1',
  clientId: 'client-1',
  clientName: 'Lucía',
  projectDescription: '',
  startsAt: '2027-01-04T16:00:00.000Z',
  priceCents: 8050,
  status: 'pending' as const,
  coverImageId: null,
}

it('shows a saved appointment with its client, tattoo and price', () => {
  const markup = renderToStaticMarkup(<AppointmentRecord appointment={appointment} />)

  expect(markup).toContain('lunes, 4 de enero de 2027, 17:00')
  expect(markup).toContain('80,50 €')
  expect(markup).toContain('Pendiente')
  expect(markup).toContain('href="/clients/client-1"')
  expect(markup).toContain('href="/projects/project-1"')
  expect(markup).toContain('Tatuaje sin descripción')
})

it('warns about who already has that start and lets the artist save anyway', () => {
  const markup = renderToStaticMarkup(
    <SameStartWarning matches={[appointment]} onConfirm={() => {}} />,
  )

  expect(markup).toContain('role="alert"')
  expect(markup).toContain('Lucía')
  expect(markup).toContain('Guardar igualmente')
})

const agenda = (appointments: Appointment[], selected?: string) =>
  renderToStaticMarkup(
    <AgendaView
      date="2027-01-04"
      today="2027-01-04"
      appointments={appointments}
      selected={selected}
    />,
  )

it('shows the week with the selected day and its appointments by start time', () => {
  const markup = agenda([appointment], appointment.id)

  expect(markup).toContain('lunes, 4 de enero')
  expect(markup).toContain('1 cita<')
  expect(markup).toContain('href="/days/2027-01-10"')
  expect(markup).toContain('href="/days/2026-12-28"')
  expect(markup).toContain('href="/days/2027-01-11"')
  expect(markup).toContain('href="/appointments/appointment-1"')
  expect(markup).toContain('17:00')
  expect(markup).toContain('80,50 €')
})

it('tells a cancelled appointment apart and does not count it', () => {
  const markup = agenda([{ ...appointment, status: 'cancelled' }])

  expect(markup).toContain('class="cancelled"')
  expect(markup).toContain('Cancelada')
  expect(markup).toContain('Sin citas')
})

it('shows no price on the detail of an appointment without one', () => {
  const markup = renderToStaticMarkup(
    <AppointmentRecord appointment={{ ...appointment, priceCents: null }} />,
  )
  expect(markup).not.toContain('Precio')
})
