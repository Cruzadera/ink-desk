// Containers of the appointment screens: they load, the form and views show.
import type { Appointment } from '../../shared/appointments'
import type { Loaded } from '../api'
import { getClient } from '../clients/api'
import { Images } from '../images/Images'
import { getProject } from '../projects/api'
import { BackLink } from '../router'
import { useLoaded } from '../useLoaded'
import { getAppointment } from './api'
import { AppointmentForm } from './AppointmentForm'
import { APPOINTMENT_FAILURES, AppointmentRecord } from './views'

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
      <BackLink fallback={fallback} />
      <h1>Nueva cita</h1>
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

/** An appointment with what is needed to prepare it: the client, the tattoo and its images. */
export function AppointmentDetail({ id }: { id: string }) {
  const [result] = useLoaded(id, (signal) => getAppointment(id, signal))
  if (result?.kind !== 'loaded') return <Pending result={result} />
  return <Session appointment={result.value} />
}

function Session({ appointment }: { appointment: Appointment }) {
  const { clientId, projectId } = appointment
  const [project] = useLoaded(projectId, (signal) => getProject(projectId, signal))
  // Only the WhatsApp chat depends on the client, so the rest works without it.
  const [client] = useLoaded(clientId, (signal) => getClient(clientId, signal))
  return (
    <AppointmentRecord
      appointment={appointment}
      phone={client?.kind === 'loaded' ? client.value.phone : undefined}
      notes={project?.kind === 'loaded' ? project.value.notes : undefined}
    >
      {project?.kind === 'loaded' ? (
        <Images projectId={projectId} finalImageId={project.value.finalImageId} readOnly />
      ) : (
        <Pending result={project} />
      )}
    </AppointmentRecord>
  )
}
