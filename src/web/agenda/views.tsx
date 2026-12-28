import {
  addDays,
  addMonths,
  formatLongDay,
  formatMonth,
  formatPrice,
  formatTime,
  formatWeek,
  formatWeekday,
  monthGrid,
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

export type View = 'day' | 'week' | 'month'

const VIEWS: Record<
  View,
  {
    name: string
    path: string
    previous: string
    next: string
    title: (date: string) => string
    move: (date: string, periods: number) => string
    /** The dates of the period, to count its appointments. */
    covers: (date: string) => string[]
  }
> = {
  day: {
    name: 'Día',
    path: '/days',
    previous: 'Día anterior',
    next: 'Día siguiente',
    title: formatLongDay,
    move: addDays,
    covers: (date) => [date],
  },
  week: {
    name: 'Semana',
    path: '/weeks',
    previous: 'Semana anterior',
    next: 'Semana siguiente',
    title: formatWeek,
    move: (date, weeks) => addDays(date, weeks * 7),
    covers: weekOf,
  },
  month: {
    name: 'Mes',
    path: '/months',
    previous: 'Mes anterior',
    next: 'Mes siguiente',
    title: formatMonth,
    move: addMonths,
    covers: (date) => monthGrid(date).filter((day) => day.startsWith(date.slice(0, 7))),
  },
}

interface Props {
  view?: View
  /** The day shown, or one of the week or month shown, as YYYY-MM-DD. */
  date: string
  today: string
  /** Those of the days on screen; null while they load. */
  appointments: Appointment[] | null
  /** The appointment whose detail is beside the list. */
  selected?: string
}

export const onDay = (appointments: Appointment[], date: string) =>
  appointments.filter((appointment) => studioDate(appointment.startsAt) === date)

const active = (appointment: Appointment) => appointment.status !== 'cancelled'

export function AgendaView({ view = 'day', date, today, appointments, selected }: Props) {
  const { path, previous, next, title, move, covers } = VIEWS[view]
  const booked = covers(date).flatMap((day) => onDay(appointments ?? [], day).filter(active))

  return (
    <>
      <header className="page-head">
        <img className="logo home-logo" src="/logo.png" alt="Leptattoo Studio" />
        <div>
          <h1>{title(date)}</h1>
          {appointments && <span className="muted">{count(booked.length)}</span>}
        </div>
        <div className="toolbar">
          <Link to={`${path}/${move(date, -1)}`} className="button" label={previous}>
            <Icon name="back" />
          </Link>
          <Link to={`${path}/${today}`} className="button">
            Hoy
          </Link>
          <Link to={`${path}/${move(date, 1)}`} className="button" label={next}>
            <Icon name="forward" />
          </Link>
          <Link to="/appointments/new" className="button primary">
            <Icon name="plus" />
            Nueva cita
          </Link>
        </div>
      </header>
      <div className="view-switch" role="group" aria-label="Vista">
        {(Object.keys(VIEWS) as View[]).map((other) => (
          <Link key={other} to={`${VIEWS[other].path}/${date}`} current={other === view}>
            {VIEWS[other].name}
          </Link>
        ))}
      </div>
      {view === 'day' && <WeekStrip date={date} today={today} appointments={appointments ?? []} />}
      {appointments && view === 'day' && (
        <DayList date={date} appointments={appointments} selected={selected} />
      )}
      {appointments && view === 'week' && (
        <WeekList date={date} today={today} appointments={appointments} />
      )}
      {appointments && view === 'month' && (
        <MonthGrid date={date} today={today} appointments={appointments} />
      )}
    </>
  )
}

type PeriodProps = Pick<Props, 'date' | 'today'> & { appointments: Appointment[] }

function WeekStrip({ date, today, appointments }: PeriodProps) {
  return (
    <ul className="card week">
      {weekOf(date).map((weekDay) => {
        const booked = onDay(appointments, weekDay).filter(active).length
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
  )
}

/** The seven days of the week, each with its appointments. */
function WeekList({ date, today, appointments }: PeriodProps) {
  return (
    <ul className="card flush week-list">
      {weekOf(date).map((weekDay) => {
        const day = onDay(appointments, weekDay)
        return (
          <li key={weekDay} className={weekDay === today ? 'today' : undefined}>
            <h2>
              <Link to={`/days/${weekDay}`}>{formatLongDay(weekDay)}</Link>
            </h2>
            {day.length === 0 ? (
              <p className="muted">Sin citas</p>
            ) : (
              <AppointmentRows appointments={day} />
            )}
          </li>
        )
      })}
    </ul>
  )
}

const SHOWN_PER_CELL = 3

const dayLabel = (date: string, appointments: Appointment[]) => {
  const booked = appointments.filter(active).length
  const cancelled = appointments.length - booked
  const parts = [formatLongDay(date), count(booked).toLowerCase()]
  if (cancelled) parts.push(`${cancelled} ${cancelled === 1 ? 'cancelada' : 'canceladas'}`)
  return parts.join(', ')
}

/** Dots on a phone, times and names where there is room. Each day opens its day view. */
function MonthGrid({ date, today, appointments }: PeriodProps) {
  const days = monthGrid(date)
  return (
    <div className="card flush month">
      <div className="month-weekdays" aria-hidden="true">
        {days.slice(0, 7).map((day) => (
          <span key={day}>{formatWeekday(day)}</span>
        ))}
      </div>
      <ul>
        {days.map((day) => {
          const booked = onDay(appointments, day)
          const classes = [
            day.slice(0, 7) !== date.slice(0, 7) && 'outside',
            day === today && 'today',
          ]
          return (
            <li key={day}>
              <Link
                to={`/days/${day}`}
                className={classes.filter(Boolean).join(' ')}
                label={dayLabel(day, booked)}
              >
                <strong>{Number(day.slice(8))}</strong>
                <span className="month-items" aria-hidden="true">
                  {booked.slice(0, SHOWN_PER_CELL).map((appointment) => (
                    <span
                      key={appointment.id}
                      className={active(appointment) ? undefined : 'cancelled'}
                    >
                      <span>
                        {formatTime(appointment.startsAt)} {appointment.clientName}
                      </span>
                    </span>
                  ))}
                  {booked.length > SHOWN_PER_CELL && <em>+{booked.length - SHOWN_PER_CELL}</em>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The appointment open on a day: the one already open, else the first active one. */
export const selectedAppointment = (day: Appointment[], open?: string) =>
  open ?? day.find((item) => item.status !== 'cancelled')?.id

type DayListProps = Pick<Props, 'date' | 'selected'> & { appointments: Appointment[] }

function DayList({ date, appointments, selected }: DayListProps) {
  const day = onDay(appointments, date)
  if (day.length === 0) return <p className="card muted">No hay citas este día.</p>
  return (
    <section className="card flush">
      <AppointmentRows appointments={day} selected={selected} />
    </section>
  )
}

type RowsProps = Pick<Props, 'selected'> & { appointments: Appointment[] }

function AppointmentRows({ appointments, selected }: RowsProps) {
  return (
    <ul className="rows day">
      {appointments.map((appointment) => (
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
  )
}
