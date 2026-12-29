import { describe, expect, it } from 'vitest'
import { matchRoute } from './routes'

describe('matchRoute', () => {
  it.each([
    ['/', 'agenda'],
    ['/weeks/2027-01-04', 'week'],
    ['/months/2027-01-04', 'month'],
    ['/appointments/new', 'new-appointment'],
    ['/appointments/example', 'appointment'],
    ['/clients/example/appointments/new', 'client-appointment'],
    ['/projects/example/appointments/new', 'project-appointment'],
    ['/clients', 'client-search'],
    ['/clients/example', 'client'],
    ['/projects/example', 'project'],
    ['/settings', 'settings'],
    ['/earnings', 'earnings'],
    ['/clients/example/projects/new', 'new-project'],
    ['/projects/example/edit', 'edit-project'],
    ['/clients/new', 'new-client'],
    ['/clients/example/edit', 'edit-client'],
    ['/clients/', 'client-search'],
    ['/nowhere', 'not-found'],
    ['/clients/example/extra', 'not-found'],
  ])('reads %s as the %s screen', (path, screen) => {
    expect(matchRoute(path)).toBe(screen)
  })
})
