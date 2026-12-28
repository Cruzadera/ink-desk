import type { Project, ProjectStatus } from '../../shared/projects'
import type { Failure } from '../api'
import { Link } from '../router'

export const STATUS_LABELS: Record<ProjectStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En curso',
  finished: 'Terminado',
  archived: 'Archivado',
}

export const PROJECT_FAILURES: Record<Failure, string> = {
  'signed-out': 'La sesión ha caducado. Vuelve a iniciar sesión en Ajustes.',
  'not-found': 'Este tatuaje no existe.',
  error: 'No hay conexión con el servidor. Inténtalo de nuevo.',
}

export const projectTitle = (project: Project) => project.description || 'Tatuaje sin descripción'

export function ProjectList({ projects }: { projects: Project[] }) {
  return (
    <ul className="rows">
      {projects.map((project) => (
        <li key={project.id}>
          <Link to={`/projects/${project.id}`}>
            <strong>{projectTitle(project)}</strong>
            <span className="muted">
              {[STATUS_LABELS[project.status], project.bodyArea].filter(Boolean).join(' · ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function ProjectRecord({ project }: { project: Project }) {
  const details = [
    ['Estado', STATUS_LABELS[project.status]],
    ['Zona del cuerpo', project.bodyArea],
    ['Tamaño', project.size],
    ['Estilo', project.style],
  ].filter(([, value]) => value)

  return (
    <>
      <h1>{projectTitle(project)}</h1>
      <section className="card">
        <dl className="details">
          {details.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {project.notes && <p className="notes">{project.notes}</p>}
      </section>
      <div className="actions">
        <Link to="/appointments/new" className="button primary">
          + Programar cita
        </Link>
        <Link to={`/projects/${project.id}/edit`} className="button">
          Editar
        </Link>
        <Link to={`/clients/${project.clientId}`} className="button">
          Ver cliente
        </Link>
      </div>
    </>
  )
}
