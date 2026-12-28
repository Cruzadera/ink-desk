import { useState } from 'react'
import type { Client } from '../../shared/clients'
import { searchClients } from '../clients/api'
import { ClientForm } from '../clients/ClientForm'
import { FAILURES } from '../clients/views'
import { useLoaded } from '../useLoaded'

/** Chooses the client of a booking, creating them when they are missing. */
export function ClientPicker({ onPick }: { onPick: (client: Client) => void }) {
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [result] = useLoaded(query, (signal) => searchClients(query, signal))

  if (creating) {
    return (
      <>
        <button type="button" className="button" onClick={() => setCreating(false)}>
          Buscar un cliente
        </button>
        <ClientForm onSaved={onPick} />
      </>
    )
  }

  return (
    <>
      <button type="button" className="button" onClick={() => setCreating(true)}>
        Cliente nuevo
      </button>
      <section className="card flush">
        <label className="field search">
          Buscar cliente por nombre o teléfono
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <p role="status">
          {!result && 'Cargando…'}
          {result?.kind === 'loaded' && result.value.length === 0 && 'No hay ningún cliente.'}
        </p>
        {result && result.kind !== 'loaded' && <p role="alert">{FAILURES[result.kind]}</p>}
        {result?.kind === 'loaded' && (
          <ul className="rows">
            {result.value.map((client) => (
              <li key={client.id}>
                <button type="button" onClick={() => onPick(client)}>
                  <span className="row-text">
                    <strong>{client.name}</strong>
                    <span className="muted">{client.phone}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
