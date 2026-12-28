import {
  addDays,
  formatLongDay,
  formatPrice,
  formatTime,
  formatWeekday,
  studioDate,
  weekOf,
  type Appointment,
} from '../../shared/appointments'
import { APPOINTMENT_STATUS_LABELS, tattooTitle } from '../appointments/views'
import { Link } from '../router'
import { Icon } from '../ui/Icon'
import { Thumb } from '../ui/Thumb'

const count = (appointments: number) =>
  appointments === 0 ? 'Sin citas' : `${appointments} ${appointments === 1 ? 'cita' : 'citas'}`

interface Props {
  /** The day shown, as YYYY-MM-DD. */
  date: string
  today: string
  /** Those of the week of `date`; null while they load. */
  appointments: Appointment[] | null
  /** The appointment whose detail is beside the list. */
  selected?: string
}

export const onDay = (appointments: Appointment[], date: string) =>
  appointments.filter((appointment) => studioDate(appointment.startsAt) === date)

const active = (appointment: Appointment) => appointment.status !== 'cancelled'

export function AgendaView({ date, today, appointments, selected }: Props) {
  const day = onDay(appointments ?? [], date)

  return (
    <>
      <header className="page-head">
        <img className="logo home-logo" src="/logo.png" alt="Leptattoo Studio" />
        <div>
          <h1>{formatLongDay(date)}</h1>
          {appointments && <span className="muted">{count(day.filter(active).length)}</span>}
        </div>
        <div className="toolbar">
          <Link to={`/days/${addDays(date, -7)}`} className="button" label="Semana anterior">
            <Icon name="back" />
          </Link>
          <Link to={`/days/${today}`} className="button">
            Hoy
          </Link>
          <Link to={`/days/${addDays(date, 7)}`} className="button" label="Semana siguiente">
            <Icon name="forward" />
          </Link>
          <Link to="/appointments/new" className="button primary">
            <Icon name="plus" />
            Nueva cita
          </Link>
        </div>
      </header>
      <ul className="card week">
        {weekOf(date).map((weekDay) => {
          const booked = onDay(appointments ?? [], weekDay).filter(active).length
          return (
            <li key={weekDay}>
              <Link
                to={`/days/${weekDay}`}
                current={weekDay === date}
                className={weekDay === today ? 'today' : undefined}
                label={`${formatLongDay(weekDay)}, ${count(booked).toLowerCase()}`}
              >
                <span>{formatWeekday(weekDay)}</span>
                <strong>{Number(weekDay.slice(8))}</strong>
                <span className="dots" aria-hidden="true">
                  {Array.from({ length: Math.min(booked, 4) }, (_, dot) => (
                    <i key={dot} />
                  ))}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
      {appointments && <DayList date={date} appointments={appointments} selected={selected} />}
    </>
  )
}

type DayListProps = Pick<Props, 'date' | 'selected'> & { appointments: Appointment[] }

function DayList({ date, appointments, selected }: DayListProps) {
  const day = onDay(appointments, date)
  if (day.length === 0) return <p className="card muted">No hay citas este día.</p>
  return (
    <section className="card flush">
      <ul className="rows day">
        {day.map((appointment) => (
          <li key={appointment.id}>
            <Link
              to={`/appointments/${appointment.id}`}
              current={appointment.id === selected}
              className={appointment.status === 'cancelled' ? 'cancelled' : undefined}
            >
              <span className="time">{formatTime(appointment.startsAt)}</span>
              <Thumb imageId={appointment.coverImageId} name={appointment.clientName} />
              <span className="row-text">
                <strong>{appointment.clientName}</strong>
                <span className="muted">{tattooTitle(appointment)}</span>
                <span className={`status ${appointment.status}`}>
                  {APPOINTMENT_STATUS_LABELS[appointment.status]}
                </span>
              </span>
              {appointment.priceCents !== null && (
                <span className="count">{formatPrice(appointment.priceCents)}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
