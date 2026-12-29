import { describe, expect, it } from 'vitest'
import { normalizePhone } from '../../shared/clients'
import { takesPhone, warnsAboutPhone } from './phoneField'

/** What the field holds after typing the text one character at a time. */
const type = (text: string) =>
  [...text].reduce((value, key) => (takesPhone(value + key, value) ? value + key : value), '')

describe('takesPhone', () => {
  it.each([
    '612345678',
    '912345678',
    '600 11 22 33',
    '+34 600.112.233',
    '0034 (600) 112233',
    '+447911123456',
    '+123456789012345',
    '00123456789012345',
  ])('takes every character of the valid number %s', (typed) => {
    expect(type(typed)).toBe(typed)
    expect(normalizePhone(typed)).not.toBeNull()
  })

  it.each([
    ['6123456789', '612345678'],
    ['+34 600 112 2334', '+34 600 112 233'],
    ['0034 600 112 2334', '0034 600 112 233'],
    ['+1234567890123456', '+123456789012345'],
    ['001234567890123456', '00123456789012345'],
  ])('stops %s at %s', (typed, held) => {
    expect(type(typed).trim()).toBe(held)
  })

  it('does not take a paste with too many digits, instead of cutting it', () => {
    expect(takesPhone('6123456789', '')).toBe(false)
    expect(takesPhone('61234567890', '+447911123456')).toBe(false)
  })

  it('always lets characters be removed, even from a number left too long', () => {
    expect(takesPhone('447911123456', '+447911123456')).toBe(true)
    expect(takesPhone('44791112345', '447911123456')).toBe(true)
  })
})

describe('warnsAboutPhone', () => {
  it.each(['', '6', '12345', '6123', '+44 7911'])(
    'says nothing while "%s" is being typed',
    (typed) => {
      expect(warnsAboutPhone(typed, false)).toBe(false)
    },
  )

  it.each(['', '  '])('accepts "%s" once the field is left: the phone is optional', (typed) => {
    expect(warnsAboutPhone(typed, true)).toBe(false)
  })

  it.each(['12345', '512345678'])('reports %s once the field is left', (typed) => {
    expect(warnsAboutPhone(typed, true)).toBe(true)
  })

  it.each(['512345678', '+34 512 345 678'])(
    'reports %s as soon as it has no room for more digits',
    (typed) => {
      expect(warnsAboutPhone(typed, false)).toBe(true)
    },
  )

  it.each(['612345678', '912345678', '+447911123456'])('never reports %s', (typed) => {
    expect(warnsAboutPhone(typed, true)).toBe(false)
  })
})
