import { HealthStatus } from './HealthStatus'
import { useHealth } from './useHealth'

export function App() {
  const health = useHealth()

  return (
    <main>
      <h1>InkDesk</h1>
      <p>Citas, clientes y referencias del estudio.</p>
      <HealthStatus state={health} />
    </main>
  )
}
