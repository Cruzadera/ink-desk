import { useId, useState, type FormEvent } from 'react'
import { normalizePhone, type Client } from '../../shared/clients'
import { goBack, navigate } from '../router'
import { saveClient } from './api'
import { takesPhone, warnsAboutPhone } from './phoneField'
import { ClientList, FAILURES } from './views'

const INVALID_PHONE = 'Escribe un teléfono válido. Si no es de España, empieza por + y el prefijo.'

interface Props {
  client?: Client
  /** Used inside another flow: it takes the saved or chosen client instead of opening its screen. */
  onSaved?: (client: Client) => void
}

/** Creates a client, or edits the one given. */
export function ClientForm({ client, onSaved }: Props) {
  const [name, setName] = useState(client?.name ?? '')
  const [phone, setPhone] = useState(client?.phone ?? '')
  const [notes, setNotes] = useState(client?.notes ?? '')
  const [error, setError] = useState<string | null>(null)
  const [matches, setMatches] = useState<Client[]>([])
  const [saving, setSaving] = useState(false)
  // Set on leaving the field or saving, and cleared by typing again.
  const [phoneLeft, setPhoneLeft] = useState(false)
  const phoneErrorId = useId()
  const phoneError = warnsAboutPhone(phone, phoneLeft)

  async function save(allowDuplicate: boolean) {
    setMatches([])
    setPhoneLeft(true)
    if (!name.trim()) return setError('Escribe el nombre.')
    if (phone.trim() && !normalizePhone(phone)) return setError(null)
    setError(null)
    setSaving(true)
    const result = await saveClient({ name, phone, notes, allowDuplicate }, client?.id)
    setSaving(false)
    if (result.kind === 'duplicate') setMatches(result.matches)
    else if (result.kind !== 'saved') setError(FAILURES[result.kind])
    else if (onSaved) onSaved(result.client)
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
        Teléfono (opcional)
        <input
          type="tel"
          value={phone}
          autoComplete="off"
          aria-invalid={phoneError}
          aria-describedby={phoneError ? phoneErrorId : undefined}
          onBlur={() => setPhoneLeft(true)}
          onChange={(event) => {
            if (!takesPhone(event.target.value, phone)) return
            setPhone(event.target.value)
            setPhoneLeft(false)
            // The warning was about the previous number.
            setMatches([])
          }}
        />
      </label>
      {phoneError && (
        <p id={phoneErrorId} className="field-error" role="alert">
          {INVALID_PHONE}
        </p>
      )}
      <label className="field">
        Notas (opcional)
        <textarea rows={4} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      {matches.length > 0 && (
        <section className="card" role="alert">
          <h2>Ya hay un cliente con este teléfono</h2>
          {onSaved ? (
            <div className="actions">
              {matches.map((match) => (
                <button
                  key={match.id}
                  type="button"
                  className="button"
                  onClick={() => onSaved(match)}
                >
                  Usar {match.name}
                </button>
              ))}
            </div>
          ) : (
            <ClientList clients={matches} />
          )}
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
