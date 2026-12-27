import { useState } from 'react'
import { HealthStatus } from './HealthStatus'
import { Images } from './images/Images'
import { useHealth } from './useHealth'

export function App() {
  const health = useHealth()
  const [wasReady, setWasReady] = useState(false)
  if (health.kind === 'ok' && !wasReady) setWasReady(true)

  return (
    <main>
      <h1>InkDesk</h1>
      <p>Citas, clientes y referencias del estudio.</p>
      <HealthStatus state={health} />
      {/* Stays once shown: losing the connection must not discard an upload to retry. */}
      {wasReady && <Images />}
    </main>
  )
}
