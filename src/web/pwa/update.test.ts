import { describe, expect, it, vi } from 'vitest'
import { createUpdateStore, type RegisterOptions } from './update'

function setup() {
  let options!: RegisterOptions
  const activate = vi.fn(async () => {})
  const reload = vi.fn()
  const store = createUpdateStore(reload)
  store.start((given) => {
    options = given
    return activate
  })
  return { store, activate, reload, options: () => options }
}

describe('app update', () => {
  it('waits for the user when a new version is ready', () => {
    const { store, activate, reload, options } = setup()
    expect(store.getState()).toBe('current')

    options().onNeedRefresh()

    expect(store.getState()).toBe('available')
    expect(activate).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
  })

  it('activates the new version and reloads once the user accepts', () => {
    const { store, activate, reload, options } = setup()
    options().onNeedRefresh()

    store.apply()
    expect(store.getState()).toBe('updating')
    expect(activate).toHaveBeenCalledOnce()

    options().onNeedReload()
    expect(reload).toHaveBeenCalledOnce()
  })

  it('still reloads when the version is reported again after the user accepts', () => {
    const { store, reload, options } = setup()
    options().onNeedRefresh()
    store.apply()

    // A version found long after launch is reported on install and again once it waits.
    options().onNeedRefresh()
    expect(store.getState()).toBe('updating')

    options().onNeedReload()
    expect(reload).toHaveBeenCalledOnce()
  })

  it('reloads on its own when no worker controls the page, as on the first launch', async () => {
    vi.stubGlobal('navigator', { serviceWorker: { controller: null } })
    const { store, activate, reload, options } = setup()
    options().onNeedRefresh()

    store.apply()

    // The plugin only reports the takeover of pages that already had a worker.
    await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce())
    expect(activate).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('does not reload by itself when the update was accepted elsewhere', () => {
    const { store, activate, reload, options } = setup()
    options().onNeedRefresh()

    options().onNeedReload()
    expect(reload).not.toHaveBeenCalled()
    expect(store.getState()).toBe('available')

    // The new worker is already in control: a reload is all that is left.
    store.apply()
    expect(reload).toHaveBeenCalledOnce()
    expect(activate).not.toHaveBeenCalled()
  })

  it('looks for a new version when the app returns to the front', () => {
    const { options } = setup()
    const update = vi.fn(async () => {})
    const listeners: (() => void)[] = []
    const page = {
      visibilityState: 'hidden' as DocumentVisibilityState,
      addEventListener: (_: string, listener: () => void) => void listeners.push(listener),
    }
    vi.stubGlobal('document', page)

    options().onRegisteredSW('/sw.js', { update })
    listeners.forEach((listener) => listener())
    expect(update).not.toHaveBeenCalled()

    page.visibilityState = 'visible'
    listeners.forEach((listener) => listener())
    expect(update).toHaveBeenCalledOnce()
    vi.unstubAllGlobals()
  })

  it('looks for a new version every hour while the app stays open', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {} })
    const { store, activate, reload, options } = setup()
    // Without a connection the check fails: the next hour tries again.
    const update = vi.fn(async () => Promise.reject(new Error('offline')))

    options().onRegisteredSW('/sw.js', { update })
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000 - 1)
    expect(update).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1)
    expect(update).toHaveBeenCalledOnce()

    await vi.advanceTimersByTimeAsync(60 * 60 * 1000)
    expect(update).toHaveBeenCalledTimes(2)
    expect(store.getState()).toBe('current')
    expect(activate).not.toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})
