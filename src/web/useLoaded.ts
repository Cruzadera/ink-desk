import { useEffect, useState } from 'react'
import type { Loaded } from './api'

/** Loads once per key. `set` replaces the value after a change is saved. */
export function useLoaded<T>(key: string, fetcher: (signal: AbortSignal) => Promise<Loaded<T>>) {
  const [answer, setAnswer] = useState<{ key: string; result: Loaded<T> } | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    void fetcher(controller.signal).then((result) => {
      if (!controller.signal.aborted) setAnswer({ key, result })
    })
    return () => controller.abort()
    // The key says what is loaded; the fetcher is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  // A change that finishes after moving on to another key must not replace what that one loaded.
  const set = (value: T) =>
    setAnswer((last) => (last?.key === key ? { key, result: { kind: 'loaded', value } } : last))
  return [answer?.key === key ? answer.result : null, set] as const
}

/** Goes up each time a form closes, so that what was beside it loads again. */
export function useClosedForms(open: boolean) {
  const [{ wasOpen, closed }, setState] = useState({ wasOpen: open, closed: 0 })
  if (open !== wasOpen) setState({ wasOpen: open, closed: open ? closed : closed + 1 })
  return closed
}
