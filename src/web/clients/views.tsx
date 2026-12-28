import type { ReactNode } from 'react'
import { whatsappUrl, type Client } from '../../shared/clients'
import { Link } from '../router'
import type { Failure } from './api'

export const FAILURES: Record<Failure, string> = {
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'Este cliente no existe.',
  error: 'No hay conexión con el servidor. Inténtalo de nuevo.',
}

export function ClientList({ clients }: { clients: Client[] }) {
  return (
    <ul className="rows">
      {clients.map((client) => (
        <li key={client.id}>
          <Link to={`/clients/${client.id}`}>
            <strong>{client.name}</strong>
            <span className="muted">
              {client.phone}
              {client.archived && ' · Archivado'}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

interface RecordProps {
  client: Client
  busy?: boolean
  onArchive: (archived: boolean) => void
  /** The client's tattoos. */
  children?: ReactNode
}

export function ClientRecord({ client, busy, onArchive, children }: RecordProps) {
  const whatsapp = whatsappUrl(client.phone)
  return (
    <>
      <h1>{client.name}</h1>
      {client.archived && <p role="status">Cliente archivado.</p>}
      <section className="card">
        <p>
          <a href={`tel:${client.phone}`}>{client.phone}</a>
        </p>
        {client.notes && <p className="notes">{client.notes}</p>}
      </section>
      {children}
      <div className="actions">
        <Link to={`/clients/${client.id}/projects/new`} className="button primary">
          + Nuevo tatuaje
        </Link>
        {whatsapp ? (
          <a href={whatsapp} className="button" target="_blank" rel="noopener noreferrer">
            Abrir WhatsApp
          </a>
        ) : (
          <p role="alert">El teléfono no es válido para WhatsApp.</p>
        )}
        <Link to={`/clients/${client.id}/edit`} className="button">
          Editar
        </Link>
        <button
          type="button"
          className="button"
          disabled={busy}
          onClick={() => onArchive(!client.archived)}
        >
          {client.archived ? 'Recuperar cliente' : 'Archivar cliente'}
        </button>
      </div>
    </>
  )
}
