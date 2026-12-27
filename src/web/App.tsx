import { HealthStatus } from './HealthStatus'
import { Images } from './images/Images'
import { useHealth } from './useHealth'

export function App() {
  const health = useHealth()

  return (
    <main>
      <h1>InkDesk</h1>
      <p>Citas, clientes y referencias del estudio.</p>
      <HealthStatus state={health} />
      {health.kind === 'ok' && <Images />}
    </main>
  )
}
