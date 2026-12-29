// Container of the agenda: the period shown and, on the day view, the appointment open beside it.
import { useState } from 'react'
import { isDate, monthGrid, studioDate, weekOf } from '../../shared/appointments'
import { getAppointment, listAppointments } from '../appointments/api'
import { AppointmentDetail } from '../appointments/Appointments'
import { APPOINTMENT_FAILURES } from '../appointments/views'
import { BackLink, navigate } from '../router'
import { useLoaded } from '../useLoaded'
import { AgendaView, onDay, selectedAppointment, type View } from './views'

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
  const [result, setList] = useLoaded(`${from} ${to}`, (signal) =>
    listAppointments(from, to, signal),
  )
  const appointments = result?.kind === 'loaded' ? result.value : null
  // Once open it stays, even if cancelled or moved away: what is being typed on it is not lost.
  const [kept, setKept] = useState<{ day: string; id: string }>()
  const current = appointmentId ?? (kept?.day === day ? kept.id : undefined)
  // The week and the month take the whole width: an appointment opens on its day.
  const selected =
    view === 'day' ? selectedAppointment(onDay(appointments ?? [], day), current) : undefined
  if (selected && (kept?.id !== selected || kept.day !== day)) setKept({ day, id: selected })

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
          <AppointmentDetail
            back={appointmentId && <BackLink fallback={`/days/${day}`} />}
            key={selected}
            id={selected}
            onChanged={(changed) =>
              appointments &&
              setList(appointments.map((item) => (item.id === changed.id ? changed : item)))
            }
            onDeleted={(deleted) => {
              if (appointments) setList(appointments.filter((item) => item.id !== deleted.id))
              setKept(undefined)
              // Its own screen is gone with it: its day takes that place.
              if (appointmentId) navigate(`/days/${day}`, true)
            }}
          />
        </div>
      )}
    </div>
  )
}
