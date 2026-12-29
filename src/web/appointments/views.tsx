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

export const APPOINTMENT_FAILURES: Record<Failure | 'one-session', string> = {
  'one-session':
    'El tatuaje es de una sola sesión y ya tiene cita. Para añadir otra, cámbialo a varias sesiones.',
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'No se ha encontrado. Puede que ya no exista.',
  error: 'No hay conexión con el servidor. Inténtalo de nuevo.',
}

/** The tattoo of an appointment, with its session number if it has several. */
export const tattooTitle = ({ projectDescription, sessionNumber }: Appointment) =>
  (projectDescription || 'Tatuaje sin descripción') +
  (sessionNumber === null ? '' : ` · Sesión ${sessionNumber}`)

interface RecordProps {
  appointment: Appointment
  /** The way back, shown beside the client's name. */
  back?: ReactNode
  phone?: string
  /** The notes of the tattoo. */
  notes?: string
  /** Offers the status changes of the session. */
  onStatus?: (status: AppointmentStatus) => void
  /** Offers deleting the session. */
  onDelete?: () => void
  busy?: boolean
  /** The session notes. */
  children?: ReactNode
  /** The session photos, then the final design and the references. */
  images?: ReactNode
}

export function AppointmentRecord(props: RecordProps) {
  const { appointment, back, phone, notes, onStatus, onDelete, busy, children, images } = props
  const whatsapp = phone ? whatsappUrl(phone) : null
  const open = appointment.status === 'pending' || appointment.status === 'confirmed'
  return (
    <>
      <div className="detail-data">
        <section className="card">
          <div className="title-row">
            {back}
            <div>
              <h2>
                <Link to={`/clients/${appointment.clientId}`}>{appointment.clientName}</Link>
              </h2>
              <p className="muted">{tattooTitle(appointment)}</p>
            </div>
          </div>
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
            {onStatus && open && (
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => onStatus('completed')}
              >
                Marcar como realizada
              </button>
            )}
            <Link to={`/appointments/${appointment.id}/edit`} className="button">
              <Icon name="edit" />
              Editar
            </Link>
            <Link to={`/projects/${appointment.projectId}`} className="button">
              Ver tatuaje
            </Link>
            {whatsapp && (
              <a href={whatsapp} className="button" target="_blank" rel="noopener noreferrer">
                <Icon name="chat" />
                WhatsApp
              </a>
            )}
            {((onStatus && open) || onDelete) && (
              <details className="menu">
                <summary className="button" aria-label="Más acciones">
                  <Icon name="more" />
                </summary>
                <div className="menu-items">
                  {onStatus && open && (
                    <button
                      type="button"
                      className="button"
                      disabled={busy}
                      onClick={() => onStatus('cancelled')}
                    >
                      Cancelar cita
                    </button>
                  )}
                  {onDelete && (
                    <button
                      type="button"
                      className="button"
                      disabled={busy}
                      onClick={(event) => {
                        event.currentTarget.closest('details')?.removeAttribute('open')
                        onDelete()
                      }}
                    >
                      Borrar cita
                    </button>
                  )}
                </div>
              </details>
            )}
          </div>
        </section>
        {notes && (
          <section className="card">
            <h2>Notas del tatuaje</h2>
            <p className="notes">{notes}</p>
          </section>
        )}
        {children}
      </div>
      <div className="detail-images">{images}</div>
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

/** Every session of a client, as given: newest first. */
export function AppointmentHistory({ appointments }: { appointments: Appointment[] }) {
  return (
    <ul className="rows">
      {appointments.map((appointment) => (
        <li key={appointment.id}>
          <Link to={`/appointments/${appointment.id}`}>
            <span className="row-text">
              <strong>{formatStart(appointment.startsAt)}</strong>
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

/** What deleting a session removes and keeps. */
export function AppointmentDeletion({ appointment }: { appointment: Appointment }) {
  return (
    <>
      <p>
        Se borrará para siempre la cita de {appointment.clientName} del{' '}
        {formatStart(appointment.startsAt)}, con sus notas y su precio.
      </p>
      <p>El cliente, el tatuaje y las fotos de la sesión se mantienen.</p>
      {appointment.status !== 'cancelled' && (
        <p className="muted">Si no se va a hacer, cancélala: así se queda en el historial.</p>
      )}
    </>
  )
}

interface ChangedProps {
  appointment: Appointment
  /** The refused change was deleting it. */
  deleting?: boolean
}

/** A change was refused because the appointment is no longer the one it was made from. */
export function ChangedElsewhere({ appointment, deleting }: ChangedProps) {
  return (
    <section role="alert">
      <h2>Esta cita ha cambiado en otro dispositivo</h2>
      <p>
        {deleting ? 'No se ha borrado.' : 'Tus cambios no se han guardado.'} Ahora está así:{' '}
        {formatStart(appointment.startsAt)} · {formatPrice(appointment.priceCents)} ·{' '}
        {APPOINTMENT_STATUS_LABELS[appointment.status]}.
      </p>
      {appointment.notes && <p className="notes">Notas guardadas: {appointment.notes}</p>}
      <p>
        {deleting
          ? 'Revísala y vuelve a borrarla si aún quieres.'
          : 'Revísalo y vuelve a guardar si aún quieres cambiarlo.'}
      </p>
    </section>
  )
}
