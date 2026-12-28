import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { matchRoute } from './routes'
import { Screen } from './screens'

const links = (path: string) => {
  const markup = renderToStaticMarkup(
    <Screen name={matchRoute(path) as Parameters<typeof Screen>[0]['name']} />,
  )
  return [...markup.matchAll(/href="([^"]+)"/g)].map((match) => match[1])
}

// The paths of docs/validation.md, walked through the links of each placeholder.
describe('validation scenarios', () => {
  it.each([
    ['a new client gets an appointment', ['/', '/appointments/new', '/']],
    [
      'a returning client wants another tattoo',
      ['/', '/clients', '/clients/example', '/appointments/new'],
    ],
    [
      'the next session is prepared and moved',
      [
        '/',
        '/appointments/example',
        '/projects/example',
        '/appointments/example',
        '/appointments/new',
      ],
    ],
  ])('%s', (_, path) => {
    path.slice(1).forEach((next, index) => expect(links(path[index]!)).toContain(next))
  })
})

it('shows the studio logo on the main screen', () => {
  expect(renderToStaticMarkup(<Screen name="agenda" />)).toContain('alt="Leptattoo Studio"')
})
