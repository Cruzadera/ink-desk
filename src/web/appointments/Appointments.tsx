// Containers of the appointment screens: they load, the form and views show.
import { useState, type ReactNode } from 'react'
import type { Appointment, AppointmentStatus } from '../../shared/appointments'
import type { Loaded } from '../api'
import { getClient } from '../clients/api'
import { Images } from '../images/Images'
import { getProject } from '../projects/api'
import { BackTitle } from '../router'
import { ConfirmDelete } from '../ui/ConfirmDelete'
import { useLoaded } from '../useLoaded'
import { changeAppointment, deleteAppointment, getAppointment, unchanged } from './api'
import { AppointmentForm } from './AppointmentForm'
import { EditForm } from './EditForm'
import {
  APPOINTMENT_FAILURES,
  AppointmentDeletion,
  AppointmentRecord,
  ChangedElsewhere,
} from './views'

const Pending = ({ result }: { result: Loaded<unknown> | null }) =>
  result && result.kind !== 'loaded' ? (
    <p role="alert">{APPOINTMENT_FAILURES[result.kind]}</p>
  ) : (
    <p role="status">Cargando…</p>
  )

function FromClient({ clientId }: { clientId: string }) {
  const [result] = useLoaded(clientId, (signal) => getClient(clientId, signal))
  if (result?.kind !== 'loaded') return <Pending result={result} />
  return <AppointmentForm client={result.value} />
}

function FromProject({ projectId }: { projectId: string }) {
  const [result] = useLoaded(projectId, async (signal) => {
    const project = await getProject(projectId, signal)
    if (project.kind !== 'loaded') return project
    const client = await getClient(project.value.clientId, signal)
    if (client.kind !== 'loaded') return client
    return { kind: 'loaded', value: { project: project.value, client: client.value } }
  })
  if (result?.kind !== 'loaded') return <Pending result={result} />
  return <AppointmentForm {...result.value} />
}

export function NewAppointment({ clientId, projectId }: { clientId?: string; projectId?: string }) {
  const fallback = projectId ? `/projects/${projectId}` : clientId ? `/clients/${clientId}` : '/'
  return (
    <>
      <BackTitle fallback={fallback}>Nueva cita</BackTitle>
      {projectId ? (
        <FromProject projectId={projectId} />
      ) : clientId ? (
        <FromClient clientId={clientId} />
      ) : (
        <AppointmentForm />
      )}
    </>
  )
}

interface DetailProps {
  id: string
  /** Tells what shows the appointment elsewhere that it has changed. */
  onChanged?: (appointment: Appointment) => void
  /** Leaves the appointment once it has been deleted. */
  onDeleted: (appointment: Appointment) => void
  /** The way back, shown beside the client's name. */
  back?: ReactNode
}

/** An appointment with what is needed to prepare it: the client, the tattoo and its images. */
export function AppointmentDetail({ id, onChanged, onDeleted, back }: DetailProps) {
  const [result, setResult] = useLoaded(id, (signal) => getAppointment(id, signal))
  if (result?.kind !== 'loaded') {
    return (
      <>
        {back}
        <Pending result={result} />
      </>
    )
  }
  return (
    <Session
      back={back}
      appointment={result.value}
      onCurrent={(appointment) => {
        setResult(appointment)
        onChanged?.(appointment)
      }}
      onDeleted={onDeleted}
    />
  )
}

interface SessionProps {
  back?: ReactNode
  appointment: Appointment
  onCurrent: (appointment: Appointment) => void
  onDeleted: (appointment: Appointment) => void
}

function Session({ appointment, onCurrent, onDeleted, back }: SessionProps) {
  const { id, clientId, projectId } = appointment
  const [project] = useLoaded(projectId, (signal) => getProject(projectId, signal))
  // Only the WhatsApp chat depends on the client, so the rest works without it.
  const [client] = useLoaded(clientId, (signal) => getClient(clientId, signal))
  // Null while untouched, so it follows what is stored.
  const [draft, setDraft] = useState<string | null>(null)
  // What another device made this one refuse.
  const [conflict, setConflict] = useState<'change' | 'deletion' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deletion, setDeletion] = useState<{ error: string | null } | null>(null)

  async function remove() {
    setSaving(true)
    setDeletion({ error: null })
    const result = await deleteAppointment(id, appointment.version)
    setSaving(false)
    if (result.kind === 'deleted') return onDeleted(appointment)
    if (result.kind !== 'changed') return setDeletion({ error: APPOINTMENT_FAILURES[result.kind] })
    setDeletion(null)
    setConflict('deletion')
    onCurrent(result.appointment)
  }

  async function change(changes: { status?: AppointmentStatus; notes?: string }) {
    setSaving(true)
    const result = await changeAppointment(id, { ...unchanged(appointment), ...changes })
    setSaving(false)
    setConflict(result.kind === 'changed' ? 'change' : null)
    setError(null)
    if (result.kind === 'saved') {
      if (changes.notes !== undefined) setDraft(null)
      onCurrent(result.appointment)
    } else if (result.kind === 'changed') onCurrent(result.appointment)
    // Neither a status nor notes take a new start, so there is nothing to warn about.
    else if (result.kind !== 'same-start') setError(APPOINTMENT_FAILURES[result.kind])
  }

  return (
    <AppointmentRecord
      back={back}
      appointment={appointment}
      phone={client?.kind === 'loaded' ? client.value.phone : undefined}
      notes={project?.kind === 'loaded' ? project.value.notes : undefined}
      onStatus={(status) => void change({ status })}
      onDelete={() => setDeletion({ error: null })}
      busy={saving}
      images={
        <>
          <Images projectId={projectId} appointmentId={id} />
          {project?.kind === 'loaded' ? (
            <Images projectId={projectId} finalImageId={project.value.finalImageId} readOnly />
          ) : (
            <Pending result={project} />
          )}
        </>
      }
    >
      {deletion && (
        <ConfirmDelete
          title="¿Borrar esta cita?"
          confirm="Borrar cita"
          busy={saving}
          error={deletion.error}
          onConfirm={() => void remove()}
          onCancel={() => setDeletion(null)}
        >
          <AppointmentDeletion appointment={appointment} />
        </ConfirmDelete>
      )}
      {conflict && (
        <ChangedElsewhere appointment={appointment} deleting={conflict === 'deletion'} />
      )}
      {error && <p role="alert">{error}</p>}
      <form
        className="card"
        onSubmit={(event) => {
          event.preventDefault()
          void change({ notes: draft ?? appointment.notes })
        }}
      >
        <div className="form">
          <label className="field">
            Notas de la sesión
            <textarea
              rows={4}
              value={draft ?? appointment.notes}
              disabled={saving}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <button type="submit" className="button" disabled={saving || draft === null}>
            Guardar notas
          </button>
        </div>
      </form>
    </AppointmentRecord>
  )
}

export function EditAppointment({ id }: { id: string }) {
  const [result, setResult] = useLoaded(id, (signal) => getAppointment(id, signal))
  return (
    <>
      <BackTitle fallback={`/appointments/${id}`}>Editar cita</BackTitle>
      {result?.kind === 'loaded' ? (
        <EditForm appointment={result.value} onCurrent={setResult} />
      ) : (
        <Pending result={result} />
      )}
    </>
  )
}
