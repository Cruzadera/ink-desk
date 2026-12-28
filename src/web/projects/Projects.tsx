// Containers of the tattoo screens: they load and save, the views only show.
import { useState } from 'react'
import type { Loaded } from '../api'
import { Images } from '../images/Images'
import { BackLink } from '../router'
import { useLoaded } from '../useLoaded'
import { getProject, setFinalImage } from './api'
import { ProjectForm } from './ProjectForm'
import { PROJECT_FAILURES, ProjectRecord } from './views'

const useProject = (id: string) => useLoaded(id, (signal) => getProject(id, signal))

const Pending = ({ result }: { result: Loaded<unknown> | null }) =>
  result && result.kind !== 'loaded' ? (
    <p role="alert">{PROJECT_FAILURES[result.kind]}</p>
  ) : (
    <p role="status">Cargando…</p>
  )

export function NewProject({ clientId }: { clientId: string }) {
  return (
    <>
      <BackLink fallback={`/clients/${clientId}`} />
      <h1>Nuevo tatuaje</h1>
      <ProjectForm clientId={clientId} />
    </>
  )
}

export function ProjectPage({ id }: { id: string }) {
  const [result, setProject] = useProject(id)
  const [failed, setFailed] = useState<string | null>(null)

  async function chooseFinal(imageId: string | null) {
    const saved = await setFinalImage(id, imageId)
    if (saved.kind === 'saved') setProject(saved.project)
    setFailed(saved.kind === 'saved' ? null : PROJECT_FAILURES[saved.kind])
  }

  return (
    <>
      <BackLink fallback="/clients" />
      {result?.kind === 'loaded' ? (
        <>
          <ProjectRecord project={result.value} />
          {failed && <p role="alert">{failed}</p>}
          <Images
            projectId={id}
            finalImageId={result.value.finalImageId}
            onFinal={(imageId) => void chooseFinal(imageId)}
          />
        </>
      ) : (
        <Pending result={result} />
      )}
    </>
  )
}

export function EditProject({ id }: { id: string }) {
  const [result] = useProject(id)
  return (
    <>
      <BackLink fallback={`/projects/${id}`} />
      <h1>Editar tatuaje</h1>
      {result?.kind === 'loaded' ? (
        <ProjectForm project={result.value} />
      ) : (
        <Pending result={result} />
      )}
    </>
  )
}
