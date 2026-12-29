import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Appointment } from '../shared/appointments'
import { Agenda } from './agenda/Agenda'
import type { ClientContents } from '../shared/clients'
import { AgendaView, selectedAppointment } from './agenda/views'
import { AppointmentForm } from './appointments/AppointmentForm'
import {
  AppointmentDeletion,
  AppointmentHistory,
  AppointmentRecord,
  ChangedElsewhere,
  SameStartWarning,
} from './appointments/views'
import { Clients } from './clients/Clients'
import { ClientForm } from './clients/ClientForm'
import { ClientDeletion, ClientList, ClientRecord } from './clients/views'
import { offeredTattoos, ProjectList, ProjectRecord } from './projects/views'
import { BackTitle } from './router'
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
  multiSession: false,
  bookable: true,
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

it('shows a client without a phone with no chat, link or warning', () => {
  const record = renderToStaticMarkup(
    <ClientRecord client={{ ...client, phone: '' }} onArchive={() => {}} />,
  )
  const row = renderToStaticMarkup(
    <ClientList clients={[{ ...client, phone: '', archived: true }]} />,
  )

  expect(record).not.toContain('wa.me')
  expect(record).not.toContain('tel:')
  expect(record).not.toContain('El teléfono no es válido')
  expect(row).toContain('>Archivado<')
})

it('asks for the phone of a client as optional', () => {
  const markup = renderToStaticMarkup(<ClientForm />)
  const phone = /<input type="tel"[^>]*>/.exec(markup)![0]

  expect(markup).toContain('Teléfono (opcional)')
  expect(phone).not.toContain('required')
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
  notes: '',
  version: 1,
  coverImageId: null,
  multiSession: false,
  sessionNumber: null,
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

const agenda = (appointments: Appointment[], selected?: string, view?: 'day' | 'week' | 'month') =>
  renderToStaticMarkup(
    <AgendaView
      view={view}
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

it.each([
  ['day', '/days/2027-01-03', '/days/2027-01-05', '/days/2027-01-04'],
  ['week', '/weeks/2026-12-28', '/weeks/2027-01-11', '/weeks/2027-01-04'],
  ['month', '/months/2026-12-04', '/months/2027-02-04', '/months/2027-01-04'],
] as const)('moves the %s view by its period and switches view', (view, previous, next, today) => {
  const markup = agenda([], undefined, view)

  for (const href of [previous, next, today]) expect(markup).toContain(`href="${href}"`)
  for (const kind of ['days', 'weeks', 'months']) {
    expect(markup).toContain(`href="/${kind}/2027-01-04"`)
  }
})

it('lists every day of the week, Monday first, with appointments by start time', () => {
  const later = { ...appointment, id: 'appointment-2', startsAt: '2027-01-04T18:00:00.000Z' }
  const markup = agenda([appointment, later], undefined, 'week')
  const days = [...markup.matchAll(/<h2><a href="\/days\/([\d-]+)"/g)].map((match) => match[1])

  expect([days.length, days[0], days[6]]).toEqual([7, '2027-01-04', '2027-01-10'])
  expect(markup.indexOf('17:00')).toBeLessThan(markup.indexOf('19:00'))
  expect(markup).toContain('href="/appointments/appointment-2"')
})

it('marks the days of the month that have appointments, cancelled ones apart', () => {
  const cancelled = { ...appointment, id: 'appointment-2', status: 'cancelled' as const }
  const markup = agenda([appointment, cancelled], undefined, 'month')

  expect(markup).toContain('enero de 2027')
  expect(markup).toContain('aria-label="lunes, 4 de enero, 1 cita, 1 cancelada"')
  expect(markup).toContain('aria-label="martes, 5 de enero, sin citas"')
  expect(markup).toContain('class="cancelled"')
  expect(markup).toContain('href="/days/2027-01-31"')
})

it('shows no price on the detail of an appointment without one', () => {
  const markup = renderToStaticMarkup(
    <AppointmentRecord appointment={{ ...appointment, priceCents: null }} />,
  )
  expect(markup).not.toContain('Precio')
})

const record = (status: Appointment['status']) =>
  renderToStaticMarkup(
    <AppointmentRecord appointment={{ ...appointment, status }} onStatus={() => {}} />,
  )

it('offers to complete or cancel an open session, and to edit any', () => {
  for (const status of ['pending', 'confirmed'] as const) {
    expect(record(status)).toContain('Marcar como realizada')
    expect(record(status)).toContain('Cancelar cita')
  }
  expect(record('completed')).not.toContain('Marcar como realizada')
  expect(record('cancelled')).not.toContain('Cancelar cita')
  expect(record('cancelled')).toContain('href="/appointments/appointment-1/edit"')
})

it('lists the sessions of a client with their date, tattoo, price and status', () => {
  const markup = renderToStaticMarkup(
    <AppointmentHistory appointments={[{ ...appointment, status: 'cancelled' }]} />,
  )

  expect(markup).toContain('href="/appointments/appointment-1"')
  expect(markup).toContain('4 de enero de 2027')
  expect(markup).toContain('Tatuaje sin descripción')
  expect(markup).toContain('80,50 €')
  expect(markup).toContain('Cancelada')
})

it('shows what another device saved when a change is refused', () => {
  const markup = renderToStaticMarkup(
    <ChangedElsewhere appointment={{ ...appointment, notes: 'From the iPad' }} />,
  )

  expect(markup).toContain('role="alert"')
  expect(markup).toContain('17:00')
  expect(markup).toContain('80,50 €')
  expect(markup).toContain('Pendiente')
  expect(markup).toContain('From the iPad')
})

it('opens the edit screen of an appointment', () => {
  expect(matchRoute('/appointments/appointment-1/edit')).toBe('edit-appointment')
})

it('keeps the open appointment when it is cancelled or moved away', () => {
  const other = { ...appointment, id: 'other' }
  const cancelled = { ...appointment, status: 'cancelled' as const }

  expect(selectedAppointment([cancelled, other], appointment.id)).toBe(appointment.id)
  expect(selectedAppointment([other], appointment.id)).toBe(appointment.id)
  expect(selectedAppointment([cancelled, other])).toBe('other')
})

const form = <form aria-label="Formulario" />

it('opens a client form beside the client list, in place of the record', () => {
  const markup = renderToStaticMarkup(<Clients id="client-1" form={form} />)

  expect(markup).toContain('class="split open editing"')
  expect(markup).toMatch(/class="split-list".*Nuevo cliente.*class="split-detail"><form/)
})

it('opens an appointment form beside the day it is booked from', () => {
  const markup = renderToStaticMarkup(<Agenda form={form} />)

  expect(markup).toContain('class="split open editing"')
  expect(markup).toMatch(/class="split-list agenda agenda-list".*class="split-detail"><form/)
  expect(markup).toContain('href="/appointments/new"')
})

const session: Appointment = {
  id: 'example',
  projectId: 'example',
  clientId: 'example',
  clientName: 'Cliente',
  projectDescription: 'Golondrina',
  startsAt: '2027-01-04T16:00:00.000Z',
  priceCents: 8000,
  status: 'pending',
  notes: '',
  version: 1,
  coverImageId: null,
  multiSession: false,
  sessionNumber: null,
}

describe('one-session and several-session tattoos', () => {
  const taken = { ...project, bookable: false }

  it('says the kind of a tattoo', () => {
    expect(renderToStaticMarkup(<ProjectRecord project={project} />)).toContain('Una sesión')
    const several = { ...project, multiSession: true }
    expect(renderToStaticMarkup(<ProjectRecord project={several} />)).toContain('Varias sesiones')
  })

  it('does not offer another booking of a one-session tattoo that has one', () => {
    const markup = renderToStaticMarkup(<ProjectRecord project={taken} />)

    expect(markup).not.toContain('Programar cita')
    expect(markup).toContain('cámbialo a varias sesiones')
    expect(offeredTattoos([{ ...taken, coverImageId: null }])).toEqual([])
    const open = { ...project, coverImageId: null }
    expect(offeredTattoos([open, { ...open, status: 'archived' }])).toEqual([open])
  })

  it('explains it when its booking form is opened anyway', () => {
    const markup = renderToStaticMarkup(<AppointmentForm client={client} project={taken} />)

    expect(markup).toContain('una sola sesión')
    expect(markup).not.toContain('Guardar cita')
  })

  it('shows the number of a session wherever its tattoo is named', () => {
    const second = { ...session, multiSession: true, sessionNumber: 2 }
    const views = [
      <AgendaView date="2027-01-04" today="2027-01-04" appointments={[second]} />,
      <AgendaView view="week" date="2027-01-04" today="2027-01-04" appointments={[second]} />,
      <AppointmentRecord appointment={second} />,
      <AppointmentHistory appointments={[second]} />,
    ]

    for (const view of views) {
      expect(renderToStaticMarkup(view)).toContain('Golondrina · Sesión 2')
    }
    expect(renderToStaticMarkup(<AppointmentRecord appointment={session} />)).not.toContain(
      'Sesión 2',
    )
  })

  it('chooses the kind of a new tattoo when booking it', () => {
    const markup = renderToStaticMarkup(<AppointmentForm client={client} />)

    expect(markup).toContain('Una sesión')
    expect(markup).toContain('Varias sesiones')
  })
})

describe('deleting an appointment', () => {
  it.each(['pending', 'confirmed', 'completed', 'cancelled'] as const)(
    'is offered when it is %s',
    (status) => {
      const markup = renderToStaticMarkup(
        <AppointmentRecord appointment={{ ...session, status }} onDelete={() => {}} />,
      )
      expect(markup).toContain('Borrar cita')
    },
  )

  it('says what is removed, what stays and that cancelling keeps it', () => {
    const markup = renderToStaticMarkup(<AppointmentDeletion appointment={session} />)
    expect(markup).toContain('para siempre la cita de Cliente')
    expect(markup).toContain('con sus notas y su precio')
    expect(markup).toContain('El cliente, el tatuaje y las fotos de la sesión se mantienen')
    expect(markup).toContain('cancélala')
  })

  it('does not suggest cancelling one that already is', () => {
    const markup = renderToStaticMarkup(
      <AppointmentDeletion appointment={{ ...session, status: 'cancelled' }} />,
    )
    expect(markup).not.toContain('cancélala')
  })

  it('says it was not deleted when it changed on another device', () => {
    const markup = renderToStaticMarkup(<ChangedElsewhere appointment={session} deleting />)
    expect(markup).toContain('No se ha borrado')
    expect(markup).not.toContain('no se han guardado')
  })
})

describe('deleting a client', () => {
  it.each([false, true])('is offered when archived is %s', (archived) => {
    const markup = renderToStaticMarkup(
      <ClientRecord client={{ ...client, archived }} onArchive={() => {}} onDelete={() => {}} />,
    )
    expect(markup).toContain('Borrar cliente')
  })

  const summary = (contents: ClientContents, archived = false) =>
    renderToStaticMarkup(<ClientDeletion client={{ ...client, archived }} contents={contents} />)

  it('says what is removed and that archiving keeps it', () => {
    const markup = summary({ tattoos: 2, appointments: 3, images: 5 })
    expect(markup).toContain('para siempre a Cliente')
    for (const item of ['2 tatuajes', '3 citas', '5 imágenes']) expect(markup).toContain(item)
    expect(markup).toContain('No se puede deshacer')
    expect(markup).toContain('archívalo')
  })

  it('counts one of each in singular', () => {
    const markup = summary({ tattoos: 1, appointments: 1, images: 1 })
    for (const item of ['1 tatuaje<', '1 cita<', '1 imagen<']) expect(markup).toContain(item)
  })

  it('does not suggest archiving one that already is', () => {
    expect(summary({ tattoos: 0, appointments: 0, images: 0 }, true)).not.toContain('archívalo')
  })
})

it('puts the way back beside the title, named for who cannot see the arrow', () => {
  const markup = renderToStaticMarkup(<BackTitle fallback="/clients">Nuevo cliente</BackTitle>)

  expect(markup).toMatch(/^<div class="title-row"><a [^>]*aria-label="Volver"/)
  expect(markup).toContain('<h1>Nuevo cliente</h1></div>')
})
