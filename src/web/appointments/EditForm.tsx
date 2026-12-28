import { useRef, useState, type FormEvent } from 'react'
import {
  APPOINTMENT_STATUSES,
  parsePrice,
  toStartsAt,
  type Appointment,
  type AppointmentStatus,
} from '../../shared/appointments'
import { goBack } from '../router'
import { changeAppointment, unchanged } from './api'
import {
  APPOINTMENT_FAILURES,
  APPOINTMENT_STATUS_LABELS,
  ChangedElsewhere,
  SameStartWarning,
} from './views'

interface Props {
  appointment: Appointment
  /** Takes the stored appointment when it is not the one the form started from. */
  onCurrent: (appointment: Appointment) => void
}

const typedPrice = (cents: number | null) =>
  cents === null ? '' : String(cents / 100).replace('.', ',')

export function EditForm({ appointment, onCurrent }: Props) {
  // Only what was touched: the rest follows what is stored, even after another device changes it.
  const [edits, setEdits] = useState<{
    date?: string
    time?: string
    price?: string
    status?: AppointmentStatus
  }>({})
  const stored = unchanged(appointment)
  const {
    date = stored.date,
    time = stored.time,
    price = typedPrice(stored.priceCents),
    status = stored.status,
  } = edits
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  // Kept with the start it was about, so it never covers a day or time changed since.
  const [warning, setWarning] = useState<{ start: string; matches: Appointment[] } | null>(null)
  const [saving, setSaving] = useState(false)
  const sending = useRef(false)

  async function save(allowSameStart: boolean) {
    if (sending.current) return
    setWarning(null)
    setConflict(false)
    if (!toStartsAt(date, time)) return setError('Elige un día y una hora válidos.')
    const priceCents = parsePrice(price)
    if (priceCents === undefined) {
      return setError('Escribe el precio en euros, sin signo negativo, por ejemplo 80 o 80,50.')
    }
    setError(null)
    setSaving(true)
    sending.current = true
    const result = await changeAppointment(appointment.id, {
      ...stored,
      date,
      time,
      priceCents,
      status,
      allowSameStart,
    })
    sending.current = false
    setSaving(false)
    if (result.kind === 'saved') goBack(`/appointments/${appointment.id}`)
    else if (result.kind === 'same-start') {
      setWarning({ start: `${date} ${time}`, matches: result.matches })
    } else if (result.kind === 'changed') {
      setConflict(true)
      onCurrent(result.appointment)
    } else setError(APPOINTMENT_FAILURES[result.kind])
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void save(false)
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <p>
        Cliente: <strong>{appointment.clientName}</strong>
      </p>
      <label className="field">
        Día
        <input
          type="date"
          value={date}
          required
          onChange={(event) => setEdits({ ...edits, date: event.target.value })}
        />
      </label>
      <label className="field">
        Hora
        <input
          type="time"
          value={time}
          required
          onChange={(event) => setEdits({ ...edits, time: event.target.value })}
        />
      </label>
      <label className="field">
        Precio en euros (opcional)
        <input
          value={price}
          inputMode="decimal"
          autoComplete="off"
          onChange={(event) => setEdits({ ...edits, price: event.target.value })}
        />
      </label>
      <label className="field">
        Estado
        <select
          value={status}
          onChange={(event) =>
            setEdits({ ...edits, status: event.target.value as AppointmentStatus })
          }
        >
          {APPOINTMENT_STATUSES.map((value) => (
            <option key={value} value={value}>
              {APPOINTMENT_STATUS_LABELS[value]}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {conflict && <ChangedElsewhere appointment={appointment} />}
      {warning?.start === `${date} ${time}` && (
        <SameStartWarning
          matches={warning.matches}
          busy={saving}
          onConfirm={() => void save(true)}
        />
      )}
      <button type="submit" className="button primary" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  )
}
