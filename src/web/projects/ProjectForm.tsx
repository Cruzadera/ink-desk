import { useState, type FormEvent } from 'react'
import { PROJECT_STATUSES, type Project, type ProjectData } from '../../shared/projects'
import { goBack, navigate } from '../router'
import { createProject, updateProject } from './api'
import { PROJECT_FAILURES, SessionsField, STATUS_LABELS } from './views'

const EMPTY: ProjectData = {
  description: '',
  bodyArea: '',
  size: '',
  style: '',
  notes: '',
  status: 'pending',
  multiSession: false,
}

const SHORT_FIELDS = [
  ['bodyArea', 'Zona del cuerpo'],
  ['size', 'Tamaño'],
  ['style', 'Estilo'],
] as const

type Props = { project: Project; clientId?: never } | { clientId: string; project?: never }

/** Creates a tattoo for a client, or edits the one given. */
export function ProjectForm({ project, clientId }: Props) {
  const [data, setData] = useState<ProjectData>(project ?? EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const change = (field: keyof ProjectData) => (event: { target: { value: string } }) => {
    const { value } = event.target
    setData((current) => ({ ...current, [field]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    const result = project
      ? await updateProject(project.id, data)
      : await createProject(clientId, data)
    setSaving(false)
    if (result.kind !== 'saved') setError(PROJECT_FAILURES[result.kind])
    else if (project) goBack(`/projects/${project.id}`)
    else navigate(`/projects/${result.project.id}`, true)
  }

  return (
    <form className="card form" onSubmit={(event) => void submit(event)}>
      <p className="muted">Todos los datos son opcionales.</p>
      <label className="field">
        Idea o descripción
        <textarea rows={3} value={data.description} onChange={change('description')} />
      </label>
      {SHORT_FIELDS.map(([field, label]) => (
        <label key={field} className="field">
          {label}
          <input value={data[field]} autoComplete="off" onChange={change(field)} />
        </label>
      ))}
      <SessionsField
        value={data.multiSession}
        onChange={(multiSession) => setData((current) => ({ ...current, multiSession }))}
      />
      <label className="field">
        Estado
        <select value={data.status} onChange={change('status')}>
          {PROJECT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Notas
        <textarea rows={4} value={data.notes} onChange={change('notes')} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="button primary" disabled={saving}>
        {saving ? 'Guardando…' : 'Guardar tatuaje'}
      </button>
    </form>
  )
}
