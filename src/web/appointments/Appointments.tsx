// Containers of the appointment screens: they load, the form and views show.
import type { Loaded } from '../api'
import { getClient } from '../clients/api'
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

function Record({ id }: { id: string }) {
  const [result] = useLoaded(id, (signal) => getAppointment(id, signal))
  if (result?.kind !== 'loaded') return <Pending result={result} />
  return <AppointmentRecord appointment={result.value} />
}

export function AppointmentPage({ id }: { id: string }) {
  return (
    <>
      <BackLink fallback="/" />
      <Record id={id} />
    </>
  )
}
