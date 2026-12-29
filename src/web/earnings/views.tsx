import type { ReactNode } from 'react'
import {
  addDays,
  addMonths,
  formatMonth,
  formatPrice,
  formatWeekWithYear,
} from '../../shared/appointments'
import type { Earnings, Period, YearEarnings } from '../../shared/earnings'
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

const moveYears = (date: string, years: number) => addMonths(date, years * 12)

/** A date of the period that is `back` periods before the one of `today`. */
export const periodDate = (period: Period | 'year', today: string, back: number) =>
  (period === 'year' ? moveYears : PERIODS[period].move)(today, -back)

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

/** The buttons that walk through the periods, up to the current one. */
function Arrows({
  previous,
  next,
  back,
  onMove,
}: {
  previous: string
  next: string
  back: number
  onMove: (back: number) => void
}) {
  return (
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
  )
}

/** The amount of a period and what it adds up. */
function Total({ earnings }: { earnings: Earnings }) {
  return (
    <>
      <p className="total">{formatPrice(earnings.totalCents)}</p>
      <p className="muted">{completed(earnings.completed)}</p>
      {earnings.unpriced > 0 && <p>{unpricedWarning(earnings.unpriced)}</p>}
    </>
  )
}

export function PeriodCard({ period, date, back, earnings, onMove, children }: Props) {
  const { name, previous, next, title } = PERIODS[period]
  return (
    <section className="card period" aria-labelledby={`${period}-title`}>
      <h2 id={`${period}-title`}>{name}</h2>
      <p className="muted period-dates">{title(date)}</p>
      {earnings && <Total earnings={earnings} />}
      {children}
      <Arrows previous={previous} next={next} back={back} onMove={onMove} />
    </section>
  )
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** The values of the lines of a chart, from zero to a round amount of at least `max` cents. */
export function chartScale(max: number) {
  // Steps of 1, 2 or 5 times a power of ten, from 100 €.
  let step = 10_000
  for (let index = 0; max > step * 4; index++) step *= index % 3 === 1 ? 2.5 : 2
  const steps = Math.max(1, Math.ceil(max / step))
  return Array.from({ length: steps + 1 }, (_, line) => line * step)
}

interface ChartProps {
  year: string
  /** The total of each month, January first. */
  months: number[]
  /** The month of today, when the year shown is this one. */
  current?: number
}

/** One bar a month. The largest and the current one show their amount; the rest, on pointing.
 * Beside the largest, the current one does too: two amounts there would overlap. */
function YearChart({ year, months, current }: ChartProps) {
  const lines = chartScale(Math.max(...months))
  const top = lines.at(-1)!
  const largest = months.indexOf(Math.max(...months))
  const labelled = Math.abs((current ?? largest) - largest) > 1 ? [largest, current] : [largest]
  return (
    <div className="chart">
      <div className="chart-lines" aria-hidden="true">
        {[...lines].reverse().map((value) => (
          <span key={value}>
            <em>{formatPrice(value)}</em>
          </span>
        ))}
      </div>
      <ol>
        {months.map((cents, month) => (
          <li
            key={MONTHS[month]}
            tabIndex={0}
            aria-label={`${formatMonth(`${year}-${String(month + 1).padStart(2, '0')}-01`)}: ${formatPrice(cents)}`}
            aria-current={month === current ? 'date' : undefined}
          >
            <span className="chart-column" aria-hidden="true">
              <i style={{ height: `${(cents / top) * 100}%` }}>
                <b className={cents > 0 && labelled.includes(month) ? 'shown' : ''}>
                  {formatPrice(cents)}
                </b>
              </i>
            </span>
            <span className="chart-month" aria-hidden="true">
              {MONTHS[month]}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

interface YearProps {
  /** A date of the year shown. */
  date: string
  today: string
  back: number
  /** Null until it arrives. */
  earnings: YearEarnings | null
  onMove: (back: number) => void
  children?: ReactNode
}

export function YearCard({ date, today, back, earnings, onMove, children }: YearProps) {
  const year = date.slice(0, 4)
  return (
    <section className="card period year" aria-labelledby="year-title">
      <h2 id="year-title">Año</h2>
      <p className="muted">{year}</p>
      {earnings && (
        <>
          <Total earnings={earnings} />
          <YearChart
            year={year}
            months={earnings.months}
            current={back === 0 ? Number(today.slice(5, 7)) - 1 : undefined}
          />
        </>
      )}
      {children}
      <Arrows previous="Año anterior" next="Año siguiente" back={back} onMove={onMove} />
    </section>
  )
}
