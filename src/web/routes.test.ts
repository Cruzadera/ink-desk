import { describe, expect, it } from 'vitest'
import { matchRoute } from './routes'

describe('matchRoute', () => {
  it.each([
    ['/', 'agenda'],
    ['/appointments/new', 'new-appointment'],
    ['/appointments/example', 'appointment'],
    ['/clients', 'client-search'],
    ['/clients/example', 'client'],
    ['/projects/example', 'project'],
    ['/settings', 'settings'],
    ['/clients/new', 'new-client'],
    ['/clients/example/edit', 'edit-client'],
    ['/clients/', 'client-search'],
    ['/nowhere', 'not-found'],
    ['/clients/example/extra', 'not-found'],
  ])('reads %s as the %s screen', (path, screen) => {
    expect(matchRoute(path)).toBe(screen)
  })
})
