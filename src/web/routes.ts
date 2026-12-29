const ROUTES = [
  ['/', 'agenda'],
  ['/days/:date', 'day'],
  ['/weeks/:date', 'week'],
  ['/months/:date', 'month'],
  ['/appointments/new', 'new-appointment'],
  ['/appointments/:id', 'appointment'],
  ['/appointments/:id/edit', 'edit-appointment'],
  ['/clients/:id/appointments/new', 'client-appointment'],
  ['/projects/:id/appointments/new', 'project-appointment'],
  ['/clients', 'client-search'],
  ['/clients/new', 'new-client'],
  ['/clients/:id', 'client'],
  ['/clients/:id/edit', 'edit-client'],
  ['/clients/:id/projects/new', 'new-project'],
  ['/projects/:id', 'project'],
  ['/projects/:id/edit', 'edit-project'],
  ['/earnings', 'earnings'],
  ['/settings', 'settings'],
  ['/settings/import', 'calendar-import'],
] as const

export type ScreenName = (typeof ROUTES)[number][1] | 'not-found'

/** Says which screen a path opens. Order matters: fixed paths come before `:id`. */
export function matchRoute(path: string): ScreenName {
  const parts = path.replace(/(?<=.)\/$/, '').split('/')
  const route = ROUTES.find(([pattern]) => {
    const expected = pattern.split('/')
    return (
      expected.length === parts.length &&
      expected.every((part, index) => (part.startsWith(':') ? parts[index] : part === parts[index]))
    )
  })
  return route ? route[1] : 'not-found'
}
