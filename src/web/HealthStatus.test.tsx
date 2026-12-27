import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HealthStatus } from './HealthStatus'

describe('HealthStatus', () => {
  it.each([
    [{ kind: 'loading' } as const, 'Comprobando el servidor…'],
    [{ kind: 'ok', environment: 'local' } as const, 'Servidor disponible (entorno: local)'],
    [{ kind: 'error' } as const, 'No se puede conectar con el servidor'],
  ])('describes the %o state', (state, message) => {
    expect(renderToStaticMarkup(<HealthStatus state={state} />)).toContain(message)
  })

  it('offers to sign in without a session', () => {
    const markup = renderToStaticMarkup(<HealthStatus state={{ kind: 'signed-out' }} />)

    expect(markup).toContain('href="/api/login"')
    expect(markup).not.toContain('/cdn-cgi/access/logout')
  })

  it.each([{ kind: 'ok', environment: 'production' } as const, { kind: 'forbidden' } as const])(
    'offers to sign out in the %o state',
    (state) => {
      expect(renderToStaticMarkup(<HealthStatus state={state} />)).toContain(
        'href="/cdn-cgi/access/logout"',
      )
    },
  )

  it('has no sign-out in local development, where there is no Access', () => {
    const markup = renderToStaticMarkup(
      <HealthStatus state={{ kind: 'ok', environment: 'local' }} />,
    )

    expect(markup).not.toContain('<a ')
  })
})
