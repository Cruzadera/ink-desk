import { useState, type ChangeEvent } from 'react'
import { BackTitle } from '../router'
import { loadExisting, saveEntries, type Outcome } from './api'
import {
  accepted,
  grouped,
  hasWarning,
  linkClient,
  readDrafts,
  review,
  tattooKeys,
  type Draft,
  type Existing,
  type State,
} from './plan'
import { appointmentCount, ImportPreview } from './views'

interface Loaded {
  drafts: Draft[]
  existing: Existing
  /** Set when the file is read, so rows do not move while they are corrected. */
  order: number[]
  /** That order with the entries of one tattoo together, set again when a field is left. */
  arranged: number[]
}

const PROBLEMS: Record<Exclude<Outcome, 'saved' | 'already'>, string> = {
  'same-start': 'Ya hay otra cita a esa hora.',
  'one-session': 'El tatuaje es de una sola sesión y ya tiene cita.',
  'shared-phone': 'El teléfono es de otro cliente.',
  'shared-name': 'Hay varios clientes con ese nombre.',
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'No se ha podido guardar.',
  error: 'No hay conexión con el servidor. Vuelve a pulsar Importar para continuar.',
}

/** Entries to look at first, then the ready ones, then those that need nothing. */
const rank = (state: State, draft: Draft) => {
  if (state.kind === 'ready') return hasWarning(draft, state) ? 0 : 1
  return state.kind === 'incomplete' ? 0 : 2
}

export function CalendarImport() {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [choices, setChoices] = useState<Record<string, boolean>>({})
  const [separate, setSeparate] = useState<Record<string, boolean>>({})
  const [message, setMessage] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Choosing the same file again must read it again.
    event.target.value = ''
    if (!file) return
    setLoaded(null)
    setChoices({})
    setSeparate({})
    setMessage([])
    let drafts: Draft[]
    try {
      drafts = await readDrafts(await file.text())
    } catch {
      setMessage(['Ese archivo no es un calendario (.ics).'])
      return
    }
    if (drafts.length === 0) {
      setMessage(['El archivo no tiene citas.'])
      return
    }
    setBusy(true)
    const existing = await loadExisting(drafts)
    setBusy(false)
    if (existing.kind !== 'loaded') {
      setMessage([PROBLEMS[existing.kind]])
      return
    }
    const states = review(drafts, existing.value)
    const order = drafts
      .map((_, index) => index)
      .sort(
        (a, b) =>
          rank(states[a]!, drafts[a]!) - rank(states[b]!, drafts[b]!) ||
          `${drafts[a]!.date} ${drafts[a]!.time}`.localeCompare(
            `${drafts[b]!.date} ${drafts[b]!.time}`,
          ),
      )
    const arranged = grouped(order, tattooKeys(states))
    setLoaded({ drafts, existing: existing.value, order, arranged })
  }

  const states = loaded ? review(loaded.drafts, loaded.existing) : []
  const entries = loaded ? accepted(loaded.drafts, states, choices, separate) : []

  const arrange = () =>
    setLoaded(
      (current) =>
        current && {
          ...current,
          arranged: grouped(current.order, tattooKeys(review(current.drafts, current.existing))),
        },
    )

  async function save() {
    if (!loaded) return
    setBusy(true)
    const total = appointmentCount(entries.length)
    setMessage([`Importando ${total}…`])
    const results = await saveEntries(entries, (done) =>
      setMessage([`Importando ${done} de ${total}…`]),
    )
    const saved = results.filter((result) => result.outcome === 'saved').length
    const problems = results.flatMap(({ draft, outcome }) =>
      outcome === 'saved' || outcome === 'already' ? [] : [`${draft.name}: ${PROBLEMS[outcome]}`],
    )
    // What is stored now marks the saved rows.
    const existing = await loadExisting(loaded.drafts)
    if (existing.kind === 'loaded') setLoaded({ ...loaded, existing: existing.value })
    setChoices({})
    setMessage([`Importadas: ${appointmentCount(saved)}.`, ...problems])
    setBusy(false)
  }

  const count = (kind: (state: State) => boolean) => states.filter(kind).length

  return (
    <>
      <BackTitle fallback="/settings">Importar citas</BackTitle>
      <section className="card">
        <p>
          Elige el archivo .ics exportado de Google Calendar. Se lee en este dispositivo y no se
          guarda nada hasta que pulses Importar. No sincroniza con Google.
        </p>
        <label className="field">
          Archivo del calendario
          <input type="file" accept=".ics,text/calendar" disabled={busy} onChange={open} />
        </label>
        <div role="status">
          {message.map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
      </section>
      {loaded && (
        <>
          <p className="muted">
            Para importar: {entries.length} · Por revisar:{' '}
            {states.filter((state, i) => rank(state, loaded.drafts[i]!) === 0).length} · Ya
            importadas: {count((state) => state.kind === 'imported')} · No se importan:{' '}
            {count((state) => state.kind === 'skipped')}
          </p>
          <button
            type="button"
            className="button primary"
            disabled={busy || entries.length === 0}
            onClick={() => void save()}
          >
            Importar {appointmentCount(entries.length)}
          </button>
          <section className="card flush">
            <ImportPreview
              drafts={loaded.drafts}
              states={states}
              order={loaded.arranged}
              choices={choices}
              separate={separate}
              onSettle={arrange}
              onSeparate={(key, apart) => setSeparate({ ...separate, [key]: apart })}
              busy={busy}
              onEdit={(id, change) =>
                setLoaded({
                  ...loaded,
                  drafts: loaded.drafts.map((draft) =>
                    draft.id === id ? { ...draft, ...change } : draft,
                  ),
                })
              }
              onTick={(id, ticked) => setChoices({ ...choices, [id]: ticked })}
              onLink={(id, clientId) => {
                setLoaded({ ...loaded, drafts: linkClient(loaded.drafts, id, clientId) })
                arrange()
              }}
            />
          </section>
        </>
      )}
    </>
  )
}
