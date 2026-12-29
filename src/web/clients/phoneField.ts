// What the phone field does while typing. Which numbers are valid is decided by normalizePhone.
import { normalizePhone } from '../../shared/clients'

/** The most digits a valid number can have, by how it starts. The first match wins. */
const LIMITS: [start: string, digits: number][] = [
  ['0034', 13],
  ['00', 17],
  ['+34', 11],
  ['+', 15],
  ['', 9],
]

/** How many more digits fit; negative when there are already too many. */
const room = (typed: string) => {
  const compact = typed.replace(/[\s().-]/g, '')
  const [, limit] = LIMITS.find(([start]) => compact.startsWith(start))!
  return limit - typed.replace(/\D/g, '').length
}

const onlyRemoves = (next: string, previous: string) => {
  let kept = 0
  for (const character of previous) if (character === next[kept]) kept += 1
  return kept === next.length
}

/**
 * Whether the field takes the change. Removing is always allowed: without it, a number that lost
 * its prefix could not be corrected.
 */
export const takesPhone = (next: string, previous: string) =>
  room(next) >= 0 || onlyRemoves(next, previous)

/**
 * Whether to say the number is wrong: not while more can still be typed into it, and never for an
 * empty field, as the phone is optional.
 */
export const warnsAboutPhone = (typed: string, left: boolean) =>
  typed.trim() !== '' && (left || room(typed) <= 0) && !normalizePhone(typed)
