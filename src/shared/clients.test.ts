import { describe, expect, it } from 'vitest'
import { matchesClient, normalizePhone, whatsappUrl } from './clients'

describe('normalizePhone', () => {
  it.each([
    ['600 11 22 33', '+34600112233'],
    ['912-345-678', '+34912345678'],
    ['+34 600.112.233', '+34600112233'],
    ['0034 (600) 112233', '+34600112233'],
    ['+351 912 345 678', '+351912345678'],
  ])('reads %s as %s', (typed, phone) => {
    expect(normalizePhone(typed)).toBe(phone)
  })

  it.each(['', '12345', '500112233', '6001122334', '600 11 22 3x', '+0600112233', '+34 12345'])(
    'rejects "%s"',
    (typed) => {
      expect(normalizePhone(typed)).toBeNull()
    },
  )
})

it('opens the WhatsApp chat of exactly that number, only when it is valid', () => {
  expect(whatsappUrl('+34600112233')).toBe('https://wa.me/34600112233')
  expect(whatsappUrl('12345')).toBeNull()
})

describe('matchesClient', () => {
  const client = { name: 'Lucía Pérez', phone: '+34600112233' }

  it.each(['', 'lucia', 'PÉREZ', 'perez lucia', '600 11 22', '+34 600', '2233'])(
    'finds the client with "%s"',
    (query) => {
      expect(matchesClient(client, query)).toBe(true)
    },
  )

  it.each(['marta', '999', 'lucia 999'])('does not find the client with "%s"', (query) => {
    expect(matchesClient(client, query)).toBe(false)
  })
})
