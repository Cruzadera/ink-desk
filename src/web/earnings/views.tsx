import type { ReactNode } from 'react'
import {
  addDays,
  addMonths,
  formatMonth,
  formatPrice,
  formatWeekWithYear,
} from '../../shared/appointments'
import type { Earnings, Period } from '../../shared/earnings'
import { Icon } from '../ui/Icon'

const PERIODS = {
  week: {
    name: 'Semana',
    previous: 'Semana anterior',
    next: 'Semana siguiente',
    title: formatWeekWithYear,
    move: (date: string, periods: number) => addDays(date, periods * 7),
  },
  month: {
    name: 'Mes',
    previous: 'Mes anterior',
    next: 'Mes siguiente',
    title: formatMonth,
    move: addMonths,
  },
}

/** A date of the period that is `back` periods before the one of `today`. */
export const periodDate = (period: Period, today: string, back: number) =>
  PERIODS[period].move(today, -back)

const completed = (count: number) =>
  count === 0
    ? 'Sin citas realizadas'
    : `${count} ${count === 1 ? 'cita realizada' : 'citas realizadas'}`

const unpricedWarning = (count: number) =>
  count === 1
    ? '1 cita sin precio: el total no la incluye.'
    : `${count} citas sin precio: el total no las incluye.`

interface Props {
  period: Period
  /** A date of the period shown. */
  date: string
  /** How many periods before the current one. */
  back: number
  /** Null until it arrives. */
  earnings: Earnings | null
  onMove: (back: number) => void
  /** What says why there is no total. */
  children?: ReactNode
}

export function PeriodCard({ period, date, back, earnings, onMove, children }: Props) {
  const { name, previous, next, title } = PERIODS[period]
  return (
    <section className="card period" aria-labelledby={`${period}-title`}>
      <h2 id={`${period}-title`}>{name}</h2>
      <p className="muted period-dates">{title(date)}</p>
      {earnings && (
        <>
          <p className="total">{formatPrice(earnings.totalCents)}</p>
          <p className="muted">{completed(earnings.completed)}</p>
          {earnings.unpriced > 0 && <p>{unpricedWarning(earnings.unpriced)}</p>}
        </>
      )}
      {children}
      <div className="toolbar">
        <button
          type="button"
          className="button"
          aria-label={previous}
          onClick={() => onMove(back + 1)}
        >
          <Icon name="back" />
        </button>
        <button type="button" className="button" disabled={back === 0} onClick={() => onMove(0)}>
          Actual
        </button>
        <button
          type="button"
          className="button"
          aria-label={next}
          disabled={back === 0}
          onClick={() => onMove(back - 1)}
        >
          <Icon name="forward" />
        </button>
      </div>
    </section>
  )
}
