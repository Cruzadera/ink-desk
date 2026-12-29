export type Period = 'week' | 'month'

/** What the completed appointments of a studio week or month add up to. */
export interface Earnings {
  /** In euro cents. */
  totalCents: number
  completed: number
  /** Completed appointments without a price, so missing from the total. */
  unpriced: number
}
