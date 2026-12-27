export type HealthState =
  { kind: 'loading' } | { kind: 'ok'; environment: string } | { kind: 'error' }

function describeHealth(state: HealthState): string {
  switch (state.kind) {
    case 'loading':
      return 'Comprobando el servidor…'
    case 'ok':
      return `Servidor disponible (entorno: ${state.environment})`
    case 'error':
      return 'No se puede conectar con el servidor'
  }
}

export function HealthStatus({ state }: { state: HealthState }) {
  return <p role="status">{describeHealth(state)}</p>
}
