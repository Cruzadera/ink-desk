// Container of the agenda: the day shown, its week and the appointment open beside it.
import { useState } from 'react'
import { isDate, studioDate, weekOf } from '../../shared/appointments'
import { getAppointment, listAppointments } from '../appointments/api'
import { AppointmentDetail } from '../appointments/Appointments'
import { APPOINTMENT_FAILURES } from '../appointments/views'
import { BackLink } from '../router'
import { useLoaded } from '../useLoaded'
import { AgendaView, onDay } from './views'

interface Props {
  /** A day chosen on the calendar. */
  date?: string
  /** An open appointment, whose day is shown. */
  appointmentId?: string
}

export function Agenda({ date, appointmentId }: Props) {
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

  const week = weekOf(day)
  const [result] = useLoaded(week[0]!, (signal) => listAppointments(week[0]!, week[6]!, signal))
  const appointments = result?.kind === 'loaded' ? result.value : null
  const first = onDay(appointments ?? [], day).find((item) => item.status !== 'cancelled')
  const selected = appointmentId ?? first?.id

  return (
    <div className={appointmentId ? 'agenda open' : 'agenda'}>
      <div className="agenda-list">
        <AgendaView date={day} today={today} appointments={appointments} selected={selected} />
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
