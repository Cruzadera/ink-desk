export interface Health {
  status: 'ok'
  environment: string
}

export function isHealth(value: unknown): value is Health {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    value.status === 'ok' &&
    'environment' in value &&
    typeof value.environment === 'string'
  )
}
