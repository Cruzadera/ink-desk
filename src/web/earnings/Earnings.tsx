// Container of the earnings screen: each period keeps how far back it is looking.
import { useState } from 'react'
import { studioDate } from '../../shared/appointments'
import type { Period } from '../../shared/earnings'
import { APPOINTMENT_FAILURES } from '../appointments/views'
import { useLoaded } from '../useLoaded'
import { getEarnings } from './api'
import { PeriodCard, periodDate } from './views'

function PeriodEarnings({ period }: { period: Period }) {
  const [back, setBack] = useState(0)
  const date = periodDate(period, studioDate(new Date()), back)
  const [result] = useLoaded(date, (signal) => getEarnings(period, date, signal))

  return (
    <PeriodCard
      period={period}
      date={date}
      back={back}
      earnings={result?.kind === 'loaded' ? result.value : null}
      onMove={setBack}
    >
      {result === null && <p role="status">Cargando…</p>}
      {result && result.kind !== 'loaded' && (
        <p role="alert">{APPOINTMENT_FAILURES[result.kind]}</p>
      )}
    </PeriodCard>
  )
}

export function Earnings() {
  return (
    <>
      <h1>Ingresos</h1>
      <p className="muted">Suma de los precios de las citas realizadas.</p>
      <div className="earnings">
        <PeriodEarnings period="week" />
        <PeriodEarnings period="month" />
      </div>
    </>
  )
}
