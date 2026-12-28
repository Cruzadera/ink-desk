import { useSyncExternalStore, type ReactNode } from 'react'
import { uploadStore } from './images/uploadStore'
import { Link } from './router'
import type { ScreenName } from './routes'

const SECTIONS: { to: string; label: string; screens: ScreenName[] }[] = [
  { to: '/', label: 'Agenda', screens: ['agenda', 'appointment'] },
  { to: '/clients', label: 'Clientes', screens: ['client-search', 'client', 'project'] },
  { to: '/appointments/new', label: 'Nueva cita', screens: ['new-appointment'] },
  { to: '/settings', label: 'Ajustes', screens: ['settings'] },
]

const PENDING = { uploading: 'Subiendo imagen…', failed: 'Hay una imagen sin subir' }

export function Layout({ screen, children }: { screen: ScreenName; children: ReactNode }) {
  const upload = useSyncExternalStore(uploadStore.subscribe, uploadStore.getState)
  const pending =
    upload.kind === 'uploading' || upload.kind === 'failed' ? PENDING[upload.kind] : null

  return (
    <div className="shell">
      <nav aria-label="Principal">
        {SECTIONS.map(({ to, label, screens }) => (
          <Link key={to} to={to} current={screens.includes(screen)}>
            {label}
          </Link>
        ))}
      </nav>
      <main>
        {pending && screen !== 'settings' && (
          <p role="status">
            <Link to="/settings">{pending}</Link>
          </p>
        )}
        {children}
      </main>
    </div>
  )
}
