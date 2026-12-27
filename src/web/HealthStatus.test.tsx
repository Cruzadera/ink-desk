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
})
