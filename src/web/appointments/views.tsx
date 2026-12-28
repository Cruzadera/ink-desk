import {
  formatPrice,
  formatStart,
  type Appointment,
  type AppointmentStatus,
} from '../../shared/appointments'
import type { Failure } from '../api'
import { Link } from '../router'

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

const tattooTitle = (appointment: Appointment) =>
  appointment.projectDescription || 'Tatuaje sin descripción'

export function AppointmentRecord({ appointment }: { appointment: Appointment }) {
  return (
    <>
      <h1>Cita</h1>
      <section className="card">
        <dl className="details">
          <div>
            <dt>Fecha y hora</dt>
            <dd>{formatStart(appointment.startsAt)}</dd>
          </div>
          <div>
            <dt>Cliente</dt>
            <dd>
              <Link to={`/clients/${appointment.clientId}`}>{appointment.clientName}</Link>
            </dd>
          </div>
          <div>
            <dt>Tatuaje</dt>
            <dd>
              <Link to={`/projects/${appointment.projectId}`}>{tattooTitle(appointment)}</Link>
            </dd>
          </div>
          <div>
            <dt>Precio</dt>
            <dd>{formatPrice(appointment.priceCents)}</dd>
          </div>
          <div>
            <dt>Estado</dt>
            <dd>{APPOINTMENT_STATUS_LABELS[appointment.status]}</dd>
          </div>
        </dl>
      </section>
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
