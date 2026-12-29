import type { ReactNode } from 'react'
import type { ListedProject, Project, ProjectStatus } from '../../shared/projects'
import type { Failure } from '../api'
import { Link } from '../router'
import { Icon } from '../ui/Icon'
import { Thumb } from '../ui/Thumb'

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

/** A mark and the name: the status is never told by color alone. */
const Status = ({ status }: { status: ProjectStatus }) => (
  <span className={`status ${status}`}>{STATUS_LABELS[status]}</span>
)

export function ProjectList({ projects }: { projects: ListedProject[] }) {
  return (
    <ul className="tiles">
      {projects.map((project) => (
        <li key={project.id}>
          <Link to={`/projects/${project.id}`}>
            <Thumb imageId={project.coverImageId} />
            <strong>{projectTitle(project)}</strong>
            <Status status={project.status} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

interface RecordProps {
  project: Project
  /** The way back, shown beside the title. */
  back?: ReactNode
  clientName?: string
  /** The final design and the attachments. */
  children?: ReactNode
}

export function ProjectRecord({ project, back, clientName, children }: RecordProps) {
  const details = [
    ['Zona del cuerpo', project.bodyArea],
    ['Tamaño', project.size],
    ['Estilo', project.style],
  ].filter(([, value]) => value)

  return (
    <>
      <header className="page-head">
        <div className="title-row">
          {back}
          <div>
            <h1>{projectTitle(project)}</h1>
            <Link to={`/clients/${project.clientId}`} className="muted owner">
              {clientName ?? 'Ver cliente'}
            </Link>
          </div>
        </div>
        <div className="toolbar">
          <Link to={`/projects/${project.id}/edit`} className="button">
            <Icon name="edit" />
            Editar
          </Link>
          <Link to={`/projects/${project.id}/appointments/new`} className="button primary">
            <Icon name="plus" />
            Programar cita
          </Link>
        </div>
      </header>
      <div className="record">
        {children}
        <div className="record-side">
          <section className="card">
            <dl className="details">
              <div>
                <dt>Estado</dt>
                <dd>
                  <Status status={project.status} />
                </dd>
              </div>
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {project.notes && (
            <section className="card">
              <h2>Notas</h2>
              <p className="notes">{project.notes}</p>
            </section>
          )}
        </div>
      </div>
    </>
  )
}
