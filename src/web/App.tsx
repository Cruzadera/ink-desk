import { Agenda } from './agenda/Agenda'
import { EditAppointment, NewAppointment } from './appointments/Appointments'
import { Clients, EditClient, NewClient } from './clients/Clients'
import { Earnings } from './earnings/Earnings'
import { HealthStatus } from './HealthStatus'
import { CalendarImport } from './import/CalendarImport'
import { Layout } from './Layout'
import { InstallGuide, isInstalled } from './pwa/views'
import { Link, usePath } from './router'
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
      return <Agenda appointmentId={id} form={<EditAppointment key={id} id={id} />} />
    // One element for all of them, so the list keeps its search while clients and forms open.
    case 'client-search':
      return <Clients />
    case 'new-client':
      return <Clients form={<NewClient />} />
    case 'client':
      return <Clients id={id} />
    case 'edit-client':
      return <Clients id={id} form={<EditClient key={id} id={id} />} />
    case 'new-project':
      return <Clients id={id} form={<NewProject key={id} clientId={id} />} />
    case 'project':
      return <ProjectPage key={id} id={id} />
    case 'edit-project':
      return <Clients form={<EditProject key={id} id={id} />} />
    case 'new-appointment':
      return <Agenda form={<NewAppointment />} />
    case 'client-appointment':
      return <Agenda form={<NewAppointment key={id} clientId={id} />} />
    case 'project-appointment':
      return <Agenda form={<NewAppointment key={id} projectId={id} />} />
    case 'earnings':
      return <Earnings />
    case 'calendar-import':
      return <CalendarImport />
    default:
      return <NotFound />
  }
}

export function App() {
  const health = useHealth()
  const path = usePath()
  const screen = matchRoute(path)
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
            <section className="card" aria-labelledby="import-title">
              <h2 id="import-title">Google Calendar</h2>
              <p>Trae una sola vez las citas que ya tienes apuntadas.</p>
              <Link to="/settings/import" className="button">
                Importar citas
              </Link>
            </section>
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
