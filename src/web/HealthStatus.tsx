export type HealthState =
  | { kind: 'loading' }
  | { kind: 'ok'; environment: string }
  | { kind: 'signed-out' }
  | { kind: 'forbidden' }
  | { kind: 'error' }

function describeHealth(state: HealthState): string {
  switch (state.kind) {
    case 'loading':
      return 'Comprobando el servidor…'
    case 'ok':
      return `Servidor disponible (entorno: ${state.environment})`
    case 'signed-out':
      return 'No has iniciado sesión o ha caducado'
    case 'forbidden':
      return 'Esta cuenta no tiene acceso'
    case 'error':
      return 'No se puede conectar con el servidor'
  }
}

// Plain links on purpose: Access needs a full page navigation, not a fetch.
function SessionLink({ state }: { state: HealthState }) {
  if (state.kind === 'signed-out') return <a href="/api/login">Iniciar sesión</a>
  const hasAccessSession =
    state.kind === 'forbidden' || (state.kind === 'ok' && state.environment !== 'local')
  return hasAccessSession ? <a href="/cdn-cgi/access/logout">Cerrar sesión</a> : null
}

export function HealthStatus({ state }: { state: HealthState }) {
  return (
    <>
      <p role="status">{describeHealth(state)}</p>
      <SessionLink state={state} />
    </>
  )
}
