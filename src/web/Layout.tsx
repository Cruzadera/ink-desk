import { useSyncExternalStore, type ReactNode } from 'react'
import { uploadStore } from './images/uploadStore'
import { Link } from './router'
import type { ScreenName } from './routes'

const SECTIONS: { to: string; label: string; screens: ScreenName[]; icon: ReactNode }[] = [
  {
    to: '/',
    label: 'Agenda',
    screens: ['agenda', 'appointment'],
    icon: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="4" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </>
    ),
  },
  {
    to: '/clients',
    label: 'Clientes',
    screens: [
      'client-search',
      'new-client',
      'client',
      'edit-client',
      'new-project',
      'project',
      'edit-project',
    ],
    icon: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </>
    ),
  },
  {
    to: '/appointments/new',
    label: 'Nueva cita',
    screens: ['new-appointment'],
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v8M8 12h8" />
      </>
    ),
  },
  {
    to: '/settings',
    label: 'Ajustes',
    screens: ['settings'],
    icon: (
      <>
        <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="8" cy="17" r="2" />
      </>
    ),
  },
]

const PENDING = { uploading: 'Subiendo imagen…', failed: 'Hay una imagen sin subir' }

export function Layout({ screen, children }: { screen: ScreenName; children: ReactNode }) {
  const upload = useSyncExternalStore(
    uploadStore.subscribe,
    uploadStore.getState,
    uploadStore.getState,
  )
  const pending =
    upload.kind === 'uploading' || upload.kind === 'failed' ? PENDING[upload.kind] : null

  return (
    <div className="shell">
      <nav aria-label="Principal">
        {SECTIONS.map(({ to, label, screens, icon }) => (
          <Link key={to} to={to} current={screens.includes(screen)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {icon}
            </svg>
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <main>
        {pending && screen !== 'settings' && (
          <p role="status">
            {/* A project upload is followed on its own screen, the rest in Settings. */}
            <Link to={upload.projectId ? `/projects/${upload.projectId}` : '/settings'}>
              {pending}
            </Link>
          </p>
        )}
        {children}
      </main>
    </div>
  )
}
