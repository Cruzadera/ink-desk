// Container of the agenda: the period shown and, on the day view, the appointment open beside it.
import { useState } from 'react'
import { isDate, monthGrid, studioDate, weekOf } from '../../shared/appointments'
import { getAppointment, listAppointments } from '../appointments/api'
import { AppointmentDetail } from '../appointments/Appointments'
import { APPOINTMENT_FAILURES } from '../appointments/views'
import { BackLink } from '../router'
import { useLoaded } from '../useLoaded'
import { AgendaView, onDay, type View } from './views'

interface Props {
  view?: View
  /** A day chosen on the calendar. */
  date?: string
  /** An open appointment, whose day is shown. */
  appointmentId?: string
}

export function Agenda({ view = 'day', date, appointmentId }: Props) {
  const today = studioDate(new Date())
  const [open] = useLoaded(appointmentId ?? '', async (signal) =>
    appointmentId ? getAppointment(appointmentId, signal) : { kind: 'not-found' as const },
  )
  const openDay =
    appointmentId && open?.kind === 'loaded' ? studioDate(open.value.startsAt) : undefined
  const chosen = date && isDate(date) ? date : openDay
  // The last day shown stays while another appointment loads, so the list does not jump.
  const [shown, setShown] = useState(chosen ?? today)
  const day = chosen ?? (appointmentId ? shown : today)
  if (day !== shown) setShown(day)

  const days = view === 'month' ? monthGrid(day) : weekOf(day)
  const [from, to] = [days[0]!, days.at(-1)!]
  const [result] = useLoaded(`${from} ${to}`, (signal) => listAppointments(from, to, signal))
  const appointments = result?.kind === 'loaded' ? result.value : null
  const first = onDay(appointments ?? [], day).find((item) => item.status !== 'cancelled')
  // The week and the month take the whole width: an appointment opens on its day.
  const selected = view === 'day' ? (appointmentId ?? first?.id) : undefined

  return (
    <div className={`agenda ${view}-view${appointmentId ? ' open' : ''}`}>
      <div className="agenda-list">
        <AgendaView
          view={view}
          date={day}
          today={today}
          appointments={appointments}
          selected={selected}
        />
        {result === null && <p role="status">Cargando…</p>}
        {result && result.kind !== 'loaded' && (
          <p role="alert">{APPOINTMENT_FAILURES[result.kind]}</p>
        )}
      </div>
      {selected && (
        <div className="agenda-detail">
          {appointmentId && <BackLink fallback={`/days/${day}`} />}
          <AppointmentDetail key={selected} id={selected} />
        </div>
      )}
    </div>
  )
}
