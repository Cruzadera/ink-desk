export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'] as const
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number]

/** A session of a tattoo, with what identifies it on screen. There is no duration. */
export interface Appointment {
  id: string
  projectId: string
  clientId: string
  clientName: string
  projectDescription: string
  /** UTC, in ISO form. */
  startsAt: string
  /** In euro cents, informative only; null when not agreed yet. */
  priceCents: number | null
  status: AppointmentStatus
}

export const MAX_PRICE_CENTS = 99_999_999

const STUDIO_ZONE = 'Europe/Madrid'

const wallClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: STUDIO_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
})

/**
 * The UTC instant of a date and time of the studio, or null if there is no such moment.
 * A time repeated by the autumn clock change means its first occurrence.
 */
export function toStartsAt(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null
  const asUtc = Date.parse(`${date}T${time}:00Z`)
  if (Number.isNaN(asUtc)) return null
  // Madrid is one or two hours ahead: the summer offset is tried first, as it is the earlier one.
  for (const hours of [2, 1]) {
    const instant = new Date(asUtc - hours * 3_600_000)
    if (wallClock.format(instant) === `${date} ${time}`) return instant.toISOString()
  }
  return null
}

const startFormat = new Intl.DateTimeFormat('es-ES', {
  timeZone: STUDIO_ZONE,
  dateStyle: 'full',
  timeStyle: 'short',
})

export const formatStart = (startsAt: string) => startFormat.format(new Date(startsAt))

/** Cents of a price typed in euros, null when left empty, undefined when it is not a price. */
export function parsePrice(typed: string): number | null | undefined {
  const compact = typed.replace(/[\s€]/g, '')
  if (!compact) return null
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(compact)
  if (!match) return undefined
  const cents = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return cents <= MAX_PRICE_CENTS ? cents : undefined
}

export function formatPrice(cents: number | null): string {
  if (cents === null) return 'Sin precio'
  const rest = cents % 100
  return `${Math.floor(cents / 100)}${rest ? `,${String(rest).padStart(2, '0')}` : ''} €`
}
