import { useEffect, useState } from 'react'
import { isHealth } from '../shared/health'
import type { HealthState } from './HealthStatus'

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const response = await fetch('/api/health', { signal: controller.signal })
        const body: unknown = await response.json()
        if (!response.ok || !isHealth(body)) throw new Error('Unexpected health response')
        setState({ kind: 'ok', environment: body.environment })
      } catch {
        if (!controller.signal.aborted) setState({ kind: 'error' })
      }
    }

    void load()
    return () => controller.abort()
  }, [])

  return state
}
