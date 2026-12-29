import { useState } from 'react'
import { Agenda } from './agenda/Agenda'
import { EditAppointment, NewAppointment } from './appointments/Appointments'
import { Clients, EditClient, NewClient } from './clients/Clients'
import { Earnings } from './earnings/Earnings'
import { HealthStatus } from './HealthStatus'
import { Images } from './images/Images'
import { Layout } from './Layout'
import { InstallGuide, isInstalled } from './pwa/views'
import { usePath } from './router'
import { EditProject, NewProject, ProjectPage } from './projects/Projects'
import { matchRoute, type ScreenName } from './routes'
import { NotFound } from './screens'
import { ThemePicker } from './ThemePicker'
import { useHealth } from './useHealth'

function content(screen: Exclude<ScreenName, 'settings'>, path: string) {
  const id = path.split('/')[2]!
  switch (screen) {
    // One element for all of them, so the week stays loaded while moving around it.
    case 'agenda':
      return <Agenda />
    case 'day':
      return <Agenda date={id} />
    case 'week':
      return <Agenda view="week" date={id} />
    case 'month':
      return <Agenda view="month" date={id} />
    case 'appointment':
      return <Agenda appointmentId={id} />
    case 'edit-appointment':
      return <EditAppointment key={id} id={id} />
    // One element for both, so the list keeps its search while a client is opened.
    case 'client-search':
      return <Clients />
    case 'new-client':
      return <NewClient />
    case 'client':
      return <Clients id={id} />
    case 'edit-client':
      return <EditClient key={id} id={id} />
    case 'new-project':
      return <NewProject key={id} clientId={id} />
    case 'project':
      return <ProjectPage key={id} id={id} />
    case 'edit-project':
      return <EditProject key={id} id={id} />
    case 'new-appointment':
      return <NewAppointment />
    case 'client-appointment':
      return <NewAppointment key={id} clientId={id} />
    case 'project-appointment':
      return <NewAppointment key={id} projectId={id} />
    case 'earnings':
      return <Earnings />
    default:
      return <NotFound />
  }
}

export function App() {
  const health = useHealth()
  const path = usePath()
  const screen = matchRoute(path)
  const [wasReady, setWasReady] = useState(false)
  if (health.kind === 'ok' && !wasReady) setWasReady(true)
  const locked = health.kind === 'signed-out' || health.kind === 'forbidden'

  return (
    <Layout screen={screen}>
      {screen === 'settings' ? (
        <>
          <h1>Ajustes</h1>
          <div className="settings">
            <section className="card">
              <ThemePicker />
            </section>
            <section className="card" aria-labelledby="connection-title">
              <h2 id="connection-title">Conexión</h2>
              <HealthStatus state={health} />
            </section>
            <section className="card" aria-labelledby="install-title">
              <InstallGuide installed={isInstalled()} />
            </section>
            {/* Stays once shown: losing the connection must not take the retry away. */}
            {wasReady && <Images />}
          </div>
        </>
      ) : (
        <>
          {/* A missing session must be noticed wherever the app is opened. */}
          {locked && <HealthStatus state={health} />}
          {content(screen, path)}
        </>
      )}
    </Layout>
  )
}
