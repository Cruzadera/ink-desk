import type { ReactNode } from 'react'
import { BackLink, Link } from './router'
import type { ScreenName } from './routes'

interface PlaceholderProps {
  title: string
  /** Where "back" goes when there is no previous screen. */
  parent?: string
  logo?: boolean
  children?: ReactNode
}

function Placeholder({ title, parent, logo, children }: PlaceholderProps) {
  return (
    <>
      {parent && <BackLink fallback={parent} />}
      {logo && <img className="logo" src="/logo.png" alt="Leptattoo Studio" />}
      <h1>{title}</h1>
      <p className="muted">Pantalla en preparación.</p>
      <div className="actions">{children}</div>
    </>
  )
}

const action = (to: string, label: string, primary = false) => (
  <Link to={to} className={primary ? 'button primary' : 'button'}>
    {label}
  </Link>
)

/** The screens of the sketches, still without data. Their links follow docs/validation.md. */
export function Screen({ name }: { name: Exclude<ScreenName, 'settings'> }) {
  switch (name) {
    case 'agenda':
      return (
        <Placeholder title="Agenda" logo>
          {action('/appointments/example', 'Cita de ejemplo')}
          {action('/clients', 'Buscar cliente')}
          {action('/appointments/new', '+ Nueva cita', true)}
        </Placeholder>
      )
    case 'new-appointment':
      return (
        <Placeholder title="Nueva cita" parent="/">
          {action('/', 'Guardar cita', true)}
        </Placeholder>
      )
    case 'client-search':
      return (
        <Placeholder title="Buscar cliente" parent="/">
          {action('/clients/example', 'Cliente de ejemplo')}
        </Placeholder>
      )
    case 'client':
      return (
        <Placeholder title="Ficha de cliente" parent="/clients">
          {action('/projects/example', 'Tatuaje de ejemplo')}
          {action('/appointments/new', '+ Nuevo tatuaje', true)}
        </Placeholder>
      )
    case 'project':
      return (
        <Placeholder title="Tatuaje" parent="/clients">
          {action('/appointments/example', 'Sesión de ejemplo')}
          {action('/appointments/new', '+ Programar otra sesión', true)}
        </Placeholder>
      )
    case 'appointment':
      return (
        <Placeholder title="Cita" parent="/">
          {action('/projects/example', 'Ver el tatuaje')}
          {action('/appointments/new', 'Cambiar fecha')}
        </Placeholder>
      )
    case 'not-found':
      return (
        <>
          <h1>Pantalla no encontrada</h1>
          {action('/', 'Ir a la agenda', true)}
        </>
      )
  }
}
