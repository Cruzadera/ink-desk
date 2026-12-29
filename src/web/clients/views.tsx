import type { ReactNode } from 'react'
import {
  whatsappUrl,
  type Client,
  type ClientContents,
  type ListedClient,
} from '../../shared/clients'
import { Link } from '../router'
import { Icon } from '../ui/Icon'
import { Thumb } from '../ui/Thumb'
import type { Failure } from './api'

export const FAILURES: Record<Failure, string> = {
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'Este cliente no existe.',
  error: 'No hay conexión con el servidor. Inténtalo de nuevo.',
}

/** A deletion that stopped halfway is finished by repeating it. */
export const DELETION_FAILURES: Record<Failure, string> = {
  ...FAILURES,
  error:
    'No se ha podido borrar del todo y puede que sus imágenes ya no se vean. Vuelve a intentarlo.',
}

interface ListProps {
  /** Listed clients bring their image and tattoo count; duplicate warnings do not. */
  clients: (Client & Partial<ListedClient>)[]
  /** The client open beside the list. */
  selected?: string
}

const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

const tattoos = (count: number) => counted(count, 'tatuaje', 'tatuajes')

export function ClientList({ clients, selected }: ListProps) {
  return (
    <ul className="rows">
      {clients.map((client) => (
        <li key={client.id}>
          <Link to={`/clients/${client.id}`} current={client.id === selected}>
            <Thumb imageId={client.coverImageId} name={client.name} />
            <span className="row-text">
              <strong>{client.name}</strong>
              <span className="muted">
                {[client.phone, client.archived && 'Archivado'].filter(Boolean).join(' · ')}
              </span>
            </span>
            {client.projectCount !== undefined && (
              <span className="muted count">{tattoos(client.projectCount)}</span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  )
}

interface RecordProps {
  client: Client
  /** The way back, shown beside the name. */
  back?: ReactNode
  busy?: boolean
  onArchive: (archived: boolean) => void
  /** Offers deleting the client. */
  onDelete?: () => void
  /** The client's tattoos. */
  children?: ReactNode
  /** The client's sessions. */
  history?: ReactNode
}

export function ClientRecord(props: RecordProps) {
  const { client, back, busy, onArchive, onDelete, children, history } = props
  const whatsapp = whatsappUrl(client.phone)
  return (
    <article className="card">
      <header className="record-head">
        <div className="title-row">
          {back}
          <div>
            <h1>{client.name}</h1>
            {client.phone && (
              <a href={`tel:${client.phone}`} className="muted phone">
                {client.phone}
              </a>
            )}
          </div>
        </div>
        <div className="toolbar">
          {whatsapp && (
            <a href={whatsapp} className="button" target="_blank" rel="noopener noreferrer">
              <Icon name="chat" />
              WhatsApp
            </a>
          )}
          <Link to={`/clients/${client.id}/edit`} className="button">
            <Icon name="edit" />
            Editar
          </Link>
          <Link to={`/clients/${client.id}/appointments/new`} className="button">
            <Icon name="calendar" />
            Nueva cita
          </Link>
          <details className="menu">
            <summary className="button" aria-label="Más acciones">
              <Icon name="more" />
            </summary>
            <div className="menu-items">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => onArchive(!client.archived)}
              >
                {client.archived ? 'Recuperar cliente' : 'Archivar cliente'}
              </button>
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
                  Borrar cliente
                </button>
              )}
            </div>
          </details>
        </div>
      </header>
      {client.phone && !whatsapp && <p role="alert">El teléfono no es válido para WhatsApp.</p>}
      {client.archived && <p role="status">Cliente archivado.</p>}
      {client.notes && <p className="notes">{client.notes}</p>}
      <section className="section" aria-labelledby="projects-title">
        <div className="section-head">
          <h2 id="projects-title">Tatuajes</h2>
          <Link to={`/clients/${client.id}/projects/new`} className="button primary new-project">
            <Icon name="plus" />
            Nuevo tatuaje
          </Link>
        </div>
        {children}
      </section>
      {history && (
        <section className="section" aria-labelledby="history-title">
          <h2 id="history-title">Citas</h2>
          {history}
        </section>
      )}
    </article>
  )
}

/** What deleting a client removes, once it has been counted. */
export function ClientDeletion(props: { client: Client; contents?: ClientContents }) {
  const { client, contents } = props
  return (
    <>
      <p>Se borrará para siempre a {client.name}, con todo lo suyo:</p>
      {contents ? (
        <ul className="removed">
          <li>{tattoos(contents.tattoos)}</li>
          <li>{counted(contents.appointments, 'cita', 'citas')}</li>
          <li>{counted(contents.images, 'imagen', 'imágenes')}</li>
        </ul>
      ) : (
        <p role="status">Contando lo que se va a borrar…</p>
      )}
      <p>No se puede deshacer.</p>
      {!client.archived && (
        <p className="muted">
          Si solo quieres quitar al cliente de la lista, archívalo: se conserva su historial.
        </p>
      )}
    </>
  )
}
