import { useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { Icon } from './ui/Icon'

const NAVIGATED = 'inkdesk:navigated'

// How many screens of this app are behind the current one. It survives a reload.
const depth = () => (history.state as { depth?: number } | null)?.depth ?? 0

export function navigate(path: string, replace = false) {
  if (replace || path === location.pathname) history.replaceState({ depth: depth() }, '', path)
  else history.pushState({ depth: depth() + 1 }, '', path)
  window.scrollTo(0, 0)
  window.dispatchEvent(new Event(NAVIGATED))
}

function subscribe(listener: () => void) {
  window.addEventListener('popstate', listener)
  window.addEventListener(NAVIGATED, listener)
  return () => {
    window.removeEventListener('popstate', listener)
    window.removeEventListener(NAVIGATED, listener)
  }
}

export function usePath(): string {
  return useSyncExternalStore(subscribe, () => location.pathname)
}

// Leaves new tabs and other modified clicks to the browser.
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)

interface LinkProps {
  to: string
  className?: string
  current?: boolean
  /** The accessible name, when the content does not say enough. */
  label?: string
  children: ReactNode
}

export function Link({ to, className, current, label, children }: LinkProps) {
  return (
    <a
      href={to}
      className={className}
      aria-current={current ? 'page' : undefined}
      aria-label={label}
      onClick={(event) => {
        if (!isPlainClick(event)) return
        event.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}

/** Goes to the previous screen, or to `fallback` when the app was opened on this one. */
export function goBack(fallback: string) {
  if (depth() > 0) history.back()
  else navigate(fallback, true)
}

/** Returns to the previous screen, or to `fallback` when the app was opened on this one. */
export function BackLink({ fallback }: { fallback: string }) {
  return (
    <a
      href={fallback}
      className="back"
      aria-label="Volver"
      onClick={(event) => {
        if (!isPlainClick(event)) return
        event.preventDefault()
        goBack(fallback)
      }}
    >
      <Icon name="back" />
    </a>
  )
}

/** The title of a screen, with the way back beside it. */
export function BackTitle({ fallback, children }: { fallback: string; children: ReactNode }) {
  return (
    <div className="title-row">
      <BackLink fallback={fallback} />
      <h1>{children}</h1>
    </div>
  )
}
