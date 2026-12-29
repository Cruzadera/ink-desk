import { useEffect, useState } from 'react'
import type { HealthState } from './HealthStatus'
import { readSession } from './session'

export function useHealth(): HealthState {
  const [state, setState] = useState<HealthState>({ kind: 'loading' })

  useEffect(() => {
    const controller = new AbortController()

    async function load() {
      try {
        const response = await fetch('/api/health', {
          signal: controller.signal,
          redirect: 'manual',
          // Makes Access answer 401 instead of redirecting when the session has expired.
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        })
        const next = await readSession(response)
        if (!controller.signal.aborted) setState(next)
      } catch {
        if (!controller.signal.aborted) setState({ kind: 'error' })
      }
    }

    // An installed app stays open for days: check again each time it comes back to the front.
    function recheck() {
      if (document.visibilityState === 'visible') void load()
    }

    void load()
    document.addEventListener('visibilitychange', recheck)
    window.addEventListener('online', recheck)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', recheck)
      window.removeEventListener('online', recheck)
    }
  }, [])

  return state
}
