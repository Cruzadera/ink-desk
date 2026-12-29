export type UpdateState = 'current' | 'available' | 'updating'

export interface RegisterOptions {
  onNeedRefresh: () => void
  onNeedReload: () => void
  onRegisteredSW: (url: string, registration?: { update: () => Promise<unknown> }) => void
}

/** `registerSW` of the PWA plugin: it returns the call that activates the waiting version. */
type Register = (options: RegisterOptions) => () => Promise<void>

/** How often an app left open looks for a new version. */
const CHECK_EVERY = 60 * 60 * 1000

/** A new version waits until the user accepts it: a reload on its own would lose typed text. */
export function createUpdateStore(reload: () => void = () => location.reload()) {
  let state: UpdateState = 'current'
  let activate: (() => Promise<void>) | undefined
  // The new version took over from another window: only the reload is left.
  let inControl = false
  const listeners = new Set<() => void>()

  function set(next: UpdateState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    start(register: Register) {
      activate = register({
        onNeedRefresh() {
          // A version found long after launch is reported twice: the second report
          // must not undo an update the user already accepted, or it never reloads.
          if (state !== 'updating') set('available')
        },
        onNeedReload() {
          if (state === 'updating') return reload()
          inControl = true
          set('available')
        },
        onRegisteredSW(_, registration) {
          if (!registration) return
          // It fails without a connection or a session; the next check tries again.
          const check = () => void registration.update().catch(() => {})
          // An installed app stays open for days: look again each time it comes back to the front,
          // and every so often in case it never leaves it.
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') check()
          })
          setInterval(check, CHECK_EVERY)
        },
      })
    },
    apply() {
      if (inControl) return reload()
      set('updating')
      const activated = activate?.()
      // A page no worker controls, as on the first launch, is never told about the takeover.
      if (navigator.serviceWorker?.controller === null) void activated?.then(reload)
    },
  }
}

export const updateStore = createUpdateStore()
