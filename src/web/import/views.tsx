import { formatStart, studioDate, toStartsAt } from '../../shared/appointments'
import type { Skipped } from '../../shared/calendar'
import { isTicked, type Draft, type Namesake, type State } from './plan'

const SKIPPED: Record<Skipped, string> = {
  reservation: 'Dice «reservation»: no se importa.',
  cancelled: 'Cancelada en el calendario.',
  recurring: 'Es un evento que se repite: añade sus citas a mano.',
  'all-day': 'No tiene hora: añádela a mano.',
  'bad-time': 'No se puede leer su fecha u hora: añádela a mano.',
}

const PROBLEMS = {
  name: 'Falta el nombre.',
  phone: 'El teléfono no es válido: corrígelo o bórralo.',
}

/** Which client an entry without a phone joins. */
const joins = (namesake: Namesake) => {
  if (namesake.kind === 'existing') {
    const phone = namesake.phone || 'sin teléfono'
    return `Se añadirá al cliente que ya existe: ${namesake.name} (${phone}).`
  }
  if (namesake.kind === 'file') {
    return `Irá al mismo cliente que las demás citas de ${namesake.name} de este archivo.`
  }
  return `Hay varios clientes con el nombre ${namesake.name}. Escribe el teléfono para elegir uno, o marca la casilla para crear otro cliente.`
}

const when = ({ date, time }: Draft) => {
  const startsAt = time ? toStartsAt(date, time) : null
  if (startsAt) return formatStart(startsAt)
  // Noon of a date is that same date in the studio.
  const day = toStartsAt(date, '12:00')
  return day ? studioDate(day).split('-').reverse().join('/') : 'Sin fecha'
}

export const appointmentCount = (count: number) => `${count} ${count === 1 ? 'cita' : 'citas'}`

interface PreviewProps {
  drafts: Draft[]
  states: State[]
  /** The positions of the drafts, in the order they are shown. */
  order: number[]
  choices: Record<string, boolean>
  busy?: boolean
  onEdit: (id: string, change: Partial<Draft>) => void
  onTick: (id: string, ticked: boolean) => void
  /** With an empty client, the entry goes back to a new one. */
  onLink: (id: string, clientId: string) => void
}

export function ImportPreview(props: PreviewProps) {
  const { drafts, states, order, choices, busy, onEdit, onTick, onLink } = props
  return (
    <ul className="rows import-rows">
      {order.map((index) => {
        const draft = drafts[index]!
        const state = states[index]!
        const title = when(draft)

        if (state.kind === 'imported' || state.kind === 'skipped') {
          return (
            <li key={draft.id}>
              <strong>{title}</strong>
              <span>
                {state.kind === 'skipped' && state.reason === 'reservation'
                  ? // The rest of the title may be what says whose it is.
                    [draft.name, draft.description].filter(Boolean).join(' · ') || 'Sin nombre'
                  : draft.name || 'Sin nombre'}
              </span>
              <span className="muted">
                {state.kind === 'imported' ? 'Ya importada.' : SKIPPED[state.reason]}
              </span>
            </li>
          )
        }

        const field = (label: string, key: 'name' | 'phone' | 'description', type = 'text') => (
          <label className="field">
            {label}
            <input
              type={type}
              value={draft[key]}
              autoComplete="off"
              // A linked entry takes the name and phone of its client.
              disabled={busy || (!!draft.link && key !== 'description')}
              onChange={(event) => onEdit(draft.id, { [key]: event.target.value })}
            />
          </label>
        )
        return (
          <li key={draft.id}>
            <label className="import-tick">
              <input
                type="checkbox"
                checked={isTicked(draft, state, choices[draft.id])}
                disabled={busy || state.kind !== 'ready'}
                onChange={(event) => onTick(draft.id, event.target.checked)}
              />
              <strong>{title}</strong>
            </label>
            <div className="import-fields">
              {state.kind === 'ready' && state.matches && (
                <label className="field">
                  Cliente
                  <select
                    value={draft.link ?? ''}
                    disabled={busy}
                    onChange={(event) => onLink(draft.id, event.target.value)}
                  >
                    <option value="">Cliente nuevo</option>
                    {state.matches.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name} ({client.phone || 'sin teléfono'})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {field('Nombre', 'name')}
              {field('Teléfono (opcional)', 'phone', 'tel')}
              {field('Tatuaje (opcional)', 'description')}
            </div>
            {!draft.tattoo && (
              <span>No dice que sea un tatuaje. Marca la casilla para importarla.</span>
            )}
            {state.kind === 'incomplete' && (
              <span>{state.missing.map((key) => PROBLEMS[key]).join(' ')}</span>
            )}
            {state.kind === 'ready' && state.namesake && <span>{joins(state.namesake)}</span>}
            {state.kind === 'ready' &&
              state.matches &&
              !draft.link &&
              state.sharedPhone.length === 0 &&
              state.namesake?.kind !== 'several' && (
                <span>
                  Puede ser un cliente que ya existe. Elígelo en «Cliente», o marca la casilla para
                  crear uno nuevo.
                </span>
              )}
            {state.kind === 'ready' && state.sameStart.length > 0 && (
              <span>
                A la misma hora: {state.sameStart.join(', ')}. Marca la casilla para guardarla
                igualmente.
              </span>
            )}
            {state.kind === 'ready' && state.sharedPhone.length > 0 && (
              <span>
                Ese teléfono es de {state.sharedPhone.join(', ')}. Marca la casilla para crear otro
                cliente.
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
