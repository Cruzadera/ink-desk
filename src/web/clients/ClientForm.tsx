import { useState, type FormEvent } from 'react'
import { normalizePhone, type Client } from '../../shared/clients'
import { goBack, navigate } from '../router'
import { saveClient } from './api'
import { ClientList, FAILURES } from './views'

const INVALID_PHONE = 'Escribe un teléfono válido. Si no es de España, empieza por + y el prefijo.'

/** Creates a client, or edits the one given. */
export function ClientForm({ client }: { client?: Client }) {
  const [name, setName] = useState(client?.name ?? '')
  const [phone, setPhone] = useState(client?.phone ?? '')
  const [notes, setNotes] = useState(client?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [matches, setMatches] = useState<Client[]>([])
  const [saving, setSaving] = useState(false)

  async function save(allowDuplicate: boolean) {
    setMatches([])
    if (!name.trim()) return setError('Escribe el nombre.')
    if (!normalizePhone(phone)) return setError(INVALID_PHONE)
    setError(null)
    setSaving(true)
    const result = await saveClient({ name, phone, notes, allowDuplicate }, client?.id)
    setSaving(false)
    if (result.kind === 'duplicate') setMatches(result.matches)
    else if (result.kind !== 'saved') setError(FAILURES[result.kind])
    else if (client) goBack(`/clients/${client.id}`)
    else navigate(`/clients/${result.client.id}`, true)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void save(false)
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <label className="field">
        Nombre
        <input
          value={name}
          required
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className="field">
        Teléfono
        <input
          type="tel"
          value={phone}
          required
          autoComplete="off"
          onChange={(event) => {
            setPhone(event.target.value)
            // The warning was about the previous number.
            setMatches([])
          }}
        />
      </label>
      <label className="field">
        Notas (opcional)
        <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      {matches.length > 0 && (
        <section className="card" role="alert">
          <h2>Ya hay un cliente con este teléfono</h2>
          <ClientList clients={matches} />
          <button
            type="button"
            className="button"
            disabled={saving}
            onClick={() => void save(true)}
          >
            Guardar igualmente
          </button>
        </section>
      )}
      <button type="submit" className="button primary" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar cliente'}
      </button>
    </form>
  )
}
