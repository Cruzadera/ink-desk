import { useRef, useState, type FormEvent } from 'react'
import { parsePrice, toStartsAt, type Appointment } from '../../shared/appointments'
import type { Client } from '../../shared/clients'
import type { Project } from '../../shared/projects'
import { listProjects } from '../projects/api'
import { offeredTattoos, projectTitle, SessionsField } from '../projects/views'
import { Link, navigate } from '../router'
import { useLoaded } from '../useLoaded'
import { bookAppointment } from './api'
import { ClientPicker } from './ClientPicker'
import {
  AlreadySaved,
  APPOINTMENT_FAILURES,
  APPOINTMENT_STATUS_LABELS,
  SameStartWarning,
} from './views'

interface Props {
  /** Already known when booking from a client or a tattoo. */
  client?: Client
  project?: Project
}

interface TattooProps {
  clientId: string
  value: string
  onChange: (projectId: string) => void
}

/** The client's tattoos, or a new one. */
function TattooField({ clientId, value, onChange }: TattooProps) {
  const [result] = useLoaded(clientId, (signal) => listProjects(clientId, signal))
  const projects = result?.kind === 'loaded' ? offeredTattoos(result.value) : []
  return (
    <label className="field">
      Tatuaje
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Tatuaje nuevo</option>
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {projectTitle(project)}
          </option>
        ))}
      </select>
    </label>
  )
}

export function AppointmentForm({ client: given, project }: Props) {
  // One id per booking: however many times it is sent, one appointment is stored.
  const [id] = useState(() => crypto.randomUUID())
  const [client, setClient] = useState(given ?? null)
  const [projectId, setProjectId] = useState('')
  const [description, setDescription] = useState('')
  const [multiSession, setMultiSession] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [price, setPrice] = useState('')
  const [status, setStatus] = useState<'pending' | 'confirmed'>('pending')
  const [error, setError] = useState<string | null>(null)
  // Kept with the start it was about, so it never covers a day or time changed since.
  const [warning, setWarning] = useState<{ start: string; matches: Appointment[] } | null>(null)
  const [earlier, setEarlier] = useState<Appointment | null>(null)
  const [saving, setSaving] = useState(false)
  // Two taps can arrive before the button is disabled.
  const sending = useRef(false)

  if (!client) return <ClientPicker onPick={setClient} />
  if (project && !project.bookable) {
    return (
      <p className="card">
        Este tatuaje es de una sola sesión y ya tiene cita.{' '}
        <Link to={`/projects/${project.id}/edit`}>Cámbialo a varias sesiones</Link> para añadir
        otra.
      </p>
    )
  }

  async function save(clientId: string, allowSameStart: boolean) {
    if (sending.current) return
    setWarning(null)
    setEarlier(null)
    if (!toStartsAt(date, time)) return setError('Elige un día y una hora válidos.')
    const priceCents = parsePrice(price)
    if (priceCents === undefined) {
      return setError('Escribe el precio en euros, sin signo negativo, por ejemplo 80 o 80,50.')
    }
    setError(null)
    setSaving(true)
    sending.current = true
    const chosen = project?.id ?? projectId
    const result = await bookAppointment({
      id,
      date,
      time,
      priceCents,
      status,
      allowSameStart,
      ...(chosen ? { projectId: chosen } : { clientId, description, multiSession }),
    })
    sending.current = false
    setSaving(false)
    if (result.kind === 'saved') navigate(`/appointments/${result.appointment.id}`, true)
    else if (result.kind === 'same-start') {
      setWarning({ start: `${date} ${time}`, matches: result.matches })
    } else if (result.kind === 'already-saved') setEarlier(result.appointment)
    else setError(APPOINTMENT_FAILURES[result.kind])
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void save(client!.id, false)
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <p>
        Cliente: <strong>{client.name}</strong>
      </p>
      {!given && (
        <button
          type="button"
          className="button"
          disabled={saving}
          onClick={() => {
            setClient(null)
            // The chosen tattoo belongs to this client.
            setProjectId('')
            setDescription('')
            setMultiSession(false)
          }}
        >
          Cambiar cliente
        </button>
      )}
      {project ? (
        <p>
          Tatuaje: <strong>{projectTitle(project)}</strong>
        </p>
      ) : (
        <>
          <TattooField clientId={client.id} value={projectId} onChange={setProjectId} />
          {!projectId && (
            <>
              <label className="field">
                Idea del tatuaje (opcional)
                <input
                  value={description}
                  autoComplete="off"
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
              <SessionsField value={multiSession} onChange={setMultiSession} />
            </>
          )}
        </>
      )}
      <label className="field">
        Día
        <input
          type="date"
          value={date}
          required
          onChange={(event) => setDate(event.target.value)}
        />
      </label>
      <label className="field">
        Hora
        <input
          type="time"
          value={time}
          required
          onChange={(event) => setTime(event.target.value)}
        />
      </label>
      <label className="field">
        Precio en euros (opcional)
        <input
          value={price}
          inputMode="decimal"
          autoComplete="off"
          onChange={(event) => setPrice(event.target.value)}
        />
      </label>
      <label className="field">
        Estado
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as 'pending' | 'confirmed')}
        >
          <option value="pending">{APPOINTMENT_STATUS_LABELS.pending}</option>
          <option value="confirmed">{APPOINTMENT_STATUS_LABELS.confirmed}</option>
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {earlier && <AlreadySaved appointment={earlier} />}
      {warning?.start === `${date} ${time}` && (
        <SameStartWarning
          matches={warning.matches}
          busy={saving}
          onConfirm={() => void save(client.id, true)}
        />
      )}
      <button type="submit" className="button primary" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar cita'}
      </button>
    </form>
  )
}
