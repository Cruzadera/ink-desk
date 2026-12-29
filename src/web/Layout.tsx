import { useSyncExternalStore, type ComponentProps, type ReactNode } from 'react'
import { uploadStore } from './images/uploadStore'
import { updateStore } from './pwa/update'
import { useOnline } from './pwa/useOnline'
import { StatusNotices } from './pwa/views'
import { Link } from './router'
import type { ScreenName } from './routes'
import { Icon } from './ui/Icon'

type IconName = ComponentProps<typeof Icon>['name']

const SECTIONS: { to: string; label: string; screens: ScreenName[]; icon: IconName }[] = [
  {
    to: '/',
    label: 'Agenda',
    screens: [
      'agenda',
      'day',
      'week',
      'month',
      'appointment',
      'edit-appointment',
      'new-appointment',
      'client-appointment',
      'project-appointment',
    ],
    icon: 'calendar',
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
    icon: 'person',
  },
  { to: '/earnings', label: 'Ingresos', screens: ['earnings'], icon: 'euro' },
  { to: '/settings', label: 'Ajustes', screens: ['settings'], icon: 'settings' },
]

const PENDING = { uploading: 'Subiendo imagen…', failed: 'Hay una imagen sin subir' }

export function Layout({ screen, children }: { screen: ScreenName; children: ReactNode }) {
  const upload = useSyncExternalStore(
    uploadStore.subscribe,
    uploadStore.getState,
    uploadStore.getState,
  )
  const update = useSyncExternalStore(
    updateStore.subscribe,
    updateStore.getState,
    updateStore.getState,
  )
  const online = useOnline()
  const pending =
    upload.kind === 'uploading' || upload.kind === 'failed' ? PENDING[upload.kind] : null

  return (
    <div className="shell">
      <nav aria-label="Principal">
        <img className="logo" src="/logo.png" alt="Leptattoo Studio" />
        {SECTIONS.map(({ to, label, screens, icon }) => (
          <Link key={to} to={to} current={screens.includes(screen)}>
            <Icon name={icon} />
            <span>{label}</span>
          </Link>
        ))}
      </nav>
      <main data-screen={screen}>
        <StatusNotices
          online={online}
          update={update}
          uploading={upload.kind === 'uploading'}
          onUpdate={updateStore.apply}
        />
        {pending && screen !== 'settings' && (
          <p role="status">
            {/* A session or tattoo upload is followed on its own screen, the rest in Settings. */}
            <Link
              to={
                upload.appointmentId
                  ? `/appointments/${upload.appointmentId}`
                  : upload.projectId
                    ? `/projects/${upload.projectId}`
                    : '/settings'
              }
            >
              {pending}
            </Link>
          </p>
        )}
        {children}
      </main>
    </div>
  )
}
