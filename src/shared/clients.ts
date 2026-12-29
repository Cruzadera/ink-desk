export interface ClientData {
  name: string
  /** International form, for example `+34600112233`, or empty when there is none. */
  phone: string
  notes: string
}

/** What deleting a client would remove besides the client. */
export interface ClientContents {
  tattoos: number
  appointments: number
  images: number
}

export interface Client extends ClientData {
  id: string
  archived: boolean
}

/** A client as listed: how many tattoos, and the image of the newest one that has any. */
export interface ListedClient extends Client {
  projectCount: number
  coverImageId: string | null
}

const SPANISH = /^[6-9]\d{8}$/
const INTERNATIONAL = /^\+[1-9]\d{7,14}$/

/** Returns the international form of a typed phone, or null if it cannot be one. */
export function normalizePhone(typed: string): string | null {
  const compact = typed.replace(/[\s().-]/g, '').replace(/^00/, '+')
  if (SPANISH.test(compact)) return `+34${compact}`
  if (!INTERNATIONAL.test(compact)) return null
  // A Spanish prefix needs a complete Spanish number.
  if (compact.startsWith('+34') && !SPANISH.test(compact.slice(3))) return null
  return compact
}

/** The link that opens the chat with this number. Nothing is read from WhatsApp. */
export function whatsappUrl(phone: string): string | null {
  const normalized = normalizePhone(phone)
  return normalized && `https://wa.me/${normalized.slice(1)}`
}

/** Lower case and without accents, so "lucia" finds "Lucía". */
export const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** True when the query is part of the phone, or every word of it is part of the name. */
export function matchesClient(client: Pick<ClientData, 'name' | 'phone'>, query: string) {
  if (/^[\d\s+().-]+$/.test(query)) {
    return client.phone.includes(query.replace(/[^\d+]/g, ''))
  }
  const name = fold(client.name)
  return fold(query)
    .split(/\s+/)
    .every((word) => name.includes(word))
}
