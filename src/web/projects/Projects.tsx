// Containers of the tattoo screens: they load and save, the views only show.
import { useState } from 'react'
import type { Project } from '../../shared/projects'
import type { Loaded as Answer } from '../api'
import { getClient } from '../clients/api'
import { Images } from '../images/Images'
import { BackLink, BackTitle } from '../router'
import { useLoaded } from '../useLoaded'
import { getProject, setFinalImage } from './api'
import { ProjectForm } from './ProjectForm'
import { PROJECT_FAILURES, ProjectRecord } from './views'

const useProject = (id: string) => useLoaded(id, (signal) => getProject(id, signal))

const Pending = ({ result }: { result: Answer<unknown> | null }) =>
  result && result.kind !== 'loaded' ? (
    <p role="alert">{PROJECT_FAILURES[result.kind]}</p>
  ) : (
    <p role="status">Cargando…</p>
  )

export function NewProject({ clientId }: { clientId: string }) {
  return (
    <>
      <BackTitle fallback={`/clients/${clientId}`}>Nuevo tatuaje</BackTitle>
      <ProjectForm clientId={clientId} />
    </>
  )
}

function Record({ id }: { id: string }) {
  const [result, setProject] = useProject(id)
  const [failed, setFailed] = useState<string | null>(null)

  async function chooseFinal(imageId: string | null) {
    const saved = await setFinalImage(id, imageId)
    if (saved.kind === 'saved') setProject(saved.project)
    setFailed(saved.kind === 'saved' ? null : PROJECT_FAILURES[saved.kind])
  }

  if (result?.kind !== 'loaded') {
    return (
      <>
        <BackLink fallback="/clients" />
        <Pending result={result} />
      </>
    )
  }
  return <Loaded project={result.value} failed={failed} onFinal={chooseFinal} />
}

function Loaded({
  project,
  failed,
  onFinal,
}: {
  project: Project
  failed: string | null
  onFinal: (imageId: string | null) => Promise<void>
}) {
  // The name only decorates the link to the client, which works without it.
  const [client] = useLoaded(project.clientId, (signal) => getClient(project.clientId, signal))
  return (
    <ProjectRecord
      back={<BackLink fallback="/clients" />}
      project={project}
      clientName={client?.kind === 'loaded' ? client.value.name : undefined}
    >
      {failed && <p role="alert">{failed}</p>}
      <Images
        projectId={project.id}
        finalImageId={project.finalImageId}
        onFinal={(imageId) => void onFinal(imageId)}
      />
    </ProjectRecord>
  )
}

export function ProjectPage({ id }: { id: string }) {
  return <Record id={id} />
}

export function EditProject({ id }: { id: string }) {
  const [result] = useProject(id)
  return (
    <>
      <BackTitle fallback={`/projects/${id}`}>Editar tatuaje</BackTitle>
      {result?.kind === 'loaded' ? (
        <ProjectForm project={result.value} />
      ) : (
        <Pending result={result} />
      )}
    </>
  )
}
