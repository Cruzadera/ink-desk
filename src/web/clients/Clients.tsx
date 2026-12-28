// Containers of the client screens: they load and save, the views only show.
import { useEffect, useState } from 'react'
import type { Client } from '../../shared/clients'
import { listProjects } from '../projects/api'
import { PROJECT_FAILURES, ProjectList } from '../projects/views'
import { BackLink, Link } from '../router'
import { useLoaded } from '../useLoaded'
import { getClient, searchClients, setArchived, type Loaded } from './api'
import { ClientForm } from './ClientForm'
import { ClientList, ClientRecord, FAILURES } from './views'

export function ClientSearch() {
  const [query, setQuery] = useState('')
  // The answer is kept with its query, so the message never describes a different search.
  const [answer, setAnswer] = useState<{ query: string; result: Loaded<Client[]> } | null>(null)
  const result = answer?.result

  useEffect(() => {
    const controller = new AbortController()
    void searchClients(query, controller.signal).then((next) => {
      // A slower answer to an older query must not replace a newer one.
      if (!controller.signal.aborted) setAnswer({ query, result: next })
    })
    return () => controller.abort()
  }, [query])

  return (
    <>
      <BackLink fallback="/" />
      <h1>Clientes</h1>
      <section className="card">
        <label className="field">
          Buscar por nombre o teléfono
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <p role="status">
          {!answer && 'Cargando…'}
          {result?.kind === 'loaded' &&
            result.value.length === 0 &&
            (answer?.query.trim()
              ? 'No hay ningún cliente que coincida.'
              : 'Todavía no hay clientes.')}
        </p>
        {result && result.kind !== 'loaded' && <p role="alert">{FAILURES[result.kind]}</p>}
        {result?.kind === 'loaded' && <ClientList clients={result.value} />}
      </section>
      <div className="actions">
        <Link to="/clients/new" className="button primary">
          + Nuevo cliente
        </Link>
      </div>
    </>
  )
}

export function NewClient() {
  return (
    <>
      <BackLink fallback="/clients" />
      <h1>Nuevo cliente</h1>
      <ClientForm />
    </>
  )
}

function useClient(id: string) {
  const [result, setResult] = useState<Loaded<Client> | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void getClient(id, controller.signal).then((next) => {
      if (!controller.signal.aborted) setResult(next)
    })
    return () => controller.abort()
  }, [id])
  return [result, setResult] as const
}

const Pending = ({ result }: { result: Loaded<Client> | null }) =>
  result && result.kind !== 'loaded' ? (
    <p role="alert">{FAILURES[result.kind]}</p>
  ) : (
    <p role="status">Cargando…</p>
  )

function ClientProjects({ clientId }: { clientId: string }) {
  const [result] = useLoaded(clientId, (signal) => listProjects(clientId, signal))
  return (
    <section className="card" aria-labelledby="projects-title">
      <h2 id="projects-title">Tatuajes</h2>
      {!result && <p role="status">Cargando…</p>}
      {result && result.kind !== 'loaded' && <p role="alert">{PROJECT_FAILURES[result.kind]}</p>}
      {result?.kind === 'loaded' &&
        (result.value.length ? (
          <ProjectList projects={result.value} />
        ) : (
          <p className="muted">Todavía no hay tatuajes.</p>
        ))}
    </section>
  )
}

export function ClientPage({ id }: { id: string }) {
  const [result, setResult] = useClient(id)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  async function archive(archived: boolean) {
    setBusy(true)
    const saved = await setArchived(id, archived)
    setBusy(false)
    if (saved.kind === 'saved') setResult({ kind: 'loaded', value: saved.client })
    setFailed(saved.kind === 'saved' || saved.kind === 'duplicate' ? null : FAILURES[saved.kind])
  }

  return (
    <>
      <BackLink fallback="/clients" />
      {result?.kind === 'loaded' ? (
        <ClientRecord client={result.value} busy={busy} onArchive={(next) => void archive(next)}>
          <ClientProjects clientId={id} />
        </ClientRecord>
      ) : (
        <Pending result={result} />
      )}
      {failed && <p role="alert">{failed}</p>}
    </>
  )
}

export function EditClient({ id }: { id: string }) {
  const [result] = useClient(id)
  return (
    <>
      <BackLink fallback={`/clients/${id}`} />
      <h1>Editar cliente</h1>
      {result?.kind === 'loaded' ? (
        <ClientForm client={result.value} />
      ) : (
        <Pending result={result} />
      )}
    </>
  )
}
