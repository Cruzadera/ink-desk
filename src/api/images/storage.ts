// The parts of R2 and D1 the API uses, so it does not depend on Workers types.
export interface FileStore {
  put(key: string, value: ArrayBuffer, options?: { onlyIf: Headers }): Promise<unknown>
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>
  delete(keys: string[]): Promise<unknown>
}

export interface Statement {
  bind(...values: unknown[]): Statement
  run(): Promise<{ meta: { changes: number } }>
  first<T>(): Promise<T | null>
  all<T>(): Promise<{ results: T[] }>
}

export interface Database {
  prepare(sql: string): Statement
  /** Runs the statements in one transaction. */
  batch(statements: Statement[]): Promise<unknown>
}
