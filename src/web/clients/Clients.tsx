// Containers of the client screens: they load and save, the views only show.
import { useEffect, useState, type ReactNode } from 'react'
import type { Client, ListedClient } from '../../shared/clients'
import { listClientAppointments } from '../appointments/api'
import { AppointmentHistory, APPOINTMENT_FAILURES } from '../appointments/views'
import { listProjects } from '../projects/api'
import { PROJECT_FAILURES, ProjectList } from '../projects/views'
import { BackLink, Link } from '../router'
import { Icon } from '../ui/Icon'
import { useClosedForms, useLoaded } from '../useLoaded'
import { getClient, searchClients, setArchived, type Loaded } from './api'
import { ClientForm } from './ClientForm'
import { ClientList, ClientRecord, FAILURES } from './views'

function ClientSearch({ selected, revision }: { selected?: string; revision: number }) {
  const [query, setQuery] = useState('')
  // The answer is kept with its query, so the message never describes a different search.
  const [answer, setAnswer] = useState<{ query: string; result: Loaded<ListedClient[]> } | null>(
    null,
  )
  const result = answer?.result

  useEffect(() => {
    const controller = new AbortController()
    void searchClients(query, controller.signal).then((next) => {
      // A slower answer to an older query must not replace a newer one.
      if (!controller.signal.aborted) setAnswer({ query, result: next })
    })
    return () => controller.abort()
  }, [query, revision])

  return (
    <>
      <header className="page-head">
        <h1>Clientes</h1>
        <Link to="/clients/new" className="button primary">
          <Icon name="plus" />
          Nuevo cliente
        </Link>
      </header>
      <section className="card flush">
        <label className="field search">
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
        {result?.kind === 'loaded' && <ClientList clients={result.value} selected={selected} />}
      </section>
    </>
  )
}

interface ClientsProps {
  /** The client the list marks. */
  id?: string
  /** A form opened beside the list, in place of the client's record. */
  form?: ReactNode
}

/** The list and what is open. A computer shows both; smaller screens, one of them. */
export function Clients({ id, form }: ClientsProps) {
  // Bumped when the open client changes, so the list beside it loads again.
  const [revision, setRevision] = useState(0)
  const closed = useClosedForms(Boolean(form))
  return (
    <div className={form ? 'split open editing' : id ? 'split open' : 'split'}>
      <div className="split-list">
        <ClientSearch selected={id} revision={revision + closed} />
      </div>
      <div className="split-detail">
        {form ??
          (id ? (
            <ClientPage key={id} id={id} onChanged={() => setRevision((value) => value + 1)} />
          ) : (
            <p className="card muted">Elige un cliente para ver su ficha.</p>
          ))}
      </div>
    </div>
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
  if (!result) return <p role="status">Cargando…</p>
  if (result.kind !== 'loaded') return <p role="alert">{PROJECT_FAILURES[result.kind]}</p>
  return result.value.length ? (
    <ProjectList projects={result.value} />
  ) : (
    <p className="muted">Todavía no hay tatuajes.</p>
  )
}

function ClientHistory({ clientId }: { clientId: string }) {
  const [result] = useLoaded(clientId, (signal) => listClientAppointments(clientId, signal))
  if (!result) return <p role="status">Cargando…</p>
  if (result.kind !== 'loaded') return <p role="alert">{APPOINTMENT_FAILURES[result.kind]}</p>
  return result.value.length ? (
    <AppointmentHistory appointments={result.value} />
  ) : (
    <p className="muted">Todavía no hay citas.</p>
  )
}

function ClientPage({ id, onChanged }: { id: string; onChanged: () => void }) {
  const [result, setResult] = useClient(id)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  async function archive(archived: boolean) {
    setBusy(true)
    const saved = await setArchived(id, archived)
    setBusy(false)
    if (saved.kind === 'saved') {
      setResult({ kind: 'loaded', value: saved.client })
      onChanged()
    }
    setFailed(saved.kind === 'saved' || saved.kind === 'duplicate' ? null : FAILURES[saved.kind])
  }

  return (
    <>
      <BackLink fallback="/clients" />
      {result?.kind === 'loaded' ? (
        <ClientRecord
          client={result.value}
          busy={busy}
          onArchive={(next) => void archive(next)}
          history={<ClientHistory clientId={id} />}
        >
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
