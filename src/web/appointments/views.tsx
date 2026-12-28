import type { ReactNode } from 'react'
import {
  formatPrice,
  formatStart,
  type Appointment,
  type AppointmentStatus,
} from '../../shared/appointments'
import { whatsappUrl } from '../../shared/clients'
import type { Failure } from '../api'
import { Link } from '../router'
import { Icon } from '../ui/Icon'

export const APPOINTMENT_STATUS_LABELS: Record<AppointmentStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  completed: 'Realizada',
  cancelled: 'Cancelada',
}

export const APPOINTMENT_FAILURES: Record<Failure, string> = {
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'No se ha encontrado. Puede que ya no exista.',
  error: 'No hay conexión con el servidor. Inténtalo de nuevo.',
}

export const tattooTitle = (appointment: Appointment) =>
  appointment.projectDescription || 'Tatuaje sin descripción'

interface RecordProps {
  appointment: Appointment
  phone?: string
  /** The notes of the tattoo. */
  notes?: string
  /** The final design and the references. */
  children?: ReactNode
}

export function AppointmentRecord({ appointment, phone, notes, children }: RecordProps) {
  const whatsapp = phone ? whatsappUrl(phone) : null
  return (
    <>
      <section className="card">
        <h2>
          <Link to={`/clients/${appointment.clientId}`}>{appointment.clientName}</Link>
        </h2>
        <p className="muted">{tattooTitle(appointment)}</p>
        <dl className="details">
          <div>
            <dt>Fecha y hora</dt>
            <dd>{formatStart(appointment.startsAt)}</dd>
          </div>
          {appointment.priceCents !== null && (
            <div>
              <dt>Precio</dt>
              <dd>{formatPrice(appointment.priceCents)}</dd>
            </div>
          )}
          <div>
            <dt>Estado</dt>
            <dd>
              <span className={`status ${appointment.status}`}>
                {APPOINTMENT_STATUS_LABELS[appointment.status]}
              </span>
            </dd>
          </div>
        </dl>
        <div className="actions">
          <Link to={`/projects/${appointment.projectId}`} className="button">
            Ver tatuaje
          </Link>
          {whatsapp && (
            <a href={whatsapp} className="button" target="_blank" rel="noopener noreferrer">
              <Icon name="chat" />
              WhatsApp
            </a>
          )}
        </div>
      </section>
      {notes && (
        <section className="card">
          <h2>Notas</h2>
          <p className="notes">{notes}</p>
        </section>
      )}
      {children}
    </>
  )
}

/** The booking was stored by an earlier try, with other data than the form shows now. */
export function AlreadySaved({ appointment }: { appointment: Appointment }) {
  return (
    <p role="alert">
      Esta cita ya se había guardado con otros datos: {appointment.clientName},{' '}
      {formatStart(appointment.startsAt)}. Los cambios no se han guardado.{' '}
      <Link to={`/appointments/${appointment.id}`}>Ver la cita guardada</Link>
    </p>
  )
}

interface WarningProps {
  matches: Appointment[]
  busy?: boolean
  onConfirm: () => void
}

export function SameStartWarning({ matches, busy, onConfirm }: WarningProps) {
  return (
    <section role="alert">
      <h2>Ya hay una cita a esa hora</h2>
      <ul>
        {matches.map((match) => (
          <li key={match.id}>
            {match.clientName} · {tattooTitle(match)} · {formatStart(match.startsAt)}
          </li>
        ))}
      </ul>
      <button type="button" className="button" disabled={busy} onClick={onConfirm}>
        Guardar igualmente
      </button>
    </section>
  )
}
