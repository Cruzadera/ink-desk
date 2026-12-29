import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parseCalendar } from './calendar'

const example = () => readFile('docs/examples/calendar.ics', 'utf8')

const event = (...lines: string[]) =>
  ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'UID:one', ...lines, 'END:VEVENT', 'END:VCALENDAR'].join(
    '\r\n',
  )

const one = (...lines: string[]) => parseCalendar(event(...lines))[0]!

describe('calendar export', () => {
  it('reads names, phones, descriptions and studio times of the example', async () => {
    const entries = parseCalendar(await example())

    expect(
      entries.map(({ name, phone, description, date, time, skipped }) => [
        name,
        phone,
        description,
        date,
        time,
        skipped,
      ]),
    ).toEqual([
      [
        'Lucía Ficticia',
        '+34600112233',
        'Tatuaje de golondrina en el antebrazo',
        '2027-01-11',
        '17:00',
        null,
      ],
      ['Marco Prueba', '+34611223344', 'tattoo', '2027-01-15', '10:30', null],
      [
        'Nora Ejemplo',
        '+34622334455',
        'Tatuaje de rosa en el hombro, línea fina',
        '2027-03-28',
        '17:00',
        null,
      ],
      [
        'Lucía Ficticia',
        '+34600112233',
        'Tatuaje de golondrina en el antebrazo',
        '2027-04-05',
        '17:00',
        null,
      ],
      ['Iker Demo', '', 'Tatuaje de ancla, falta el teléfono', '2027-01-20', '18:00', null],
      ['Vera Muestra', '+34633445566', '', '2027-01-22', '', 'all-day'],
      ['Reservation', '+34633445566', 'Vera Muestra', '2027-01-25', '12:00', 'reservation'],
      ['Dani Ejemplo', '+34644556677', 'Luna en el tobillo', '2027-01-26', '12:00', null],
    ])
  })

  it.each([
    ['20270327T160000Z', '17:00'],
    ['20270328T160000Z', '18:00'],
    ['20271030T160000Z', '18:00'],
    ['20271031T160000Z', '17:00'],
  ])('keeps the studio time around a clock change (%s)', (start, time) => {
    expect(one(`DTSTART:${start}`).time).toBe(time)
  })

  it('converts a time written in another zone', () => {
    const entry = one('DTSTART;TZID=America/New_York:20270110T120000')

    expect([entry.date, entry.time]).toEqual(['2027-01-10', '18:00'])
  })

  it('joins folded lines', () => {
    expect(one('DTSTART:20270110T120000Z', 'SUMMARY:Ana Fic', ' ticia 600112233').name).toBe(
      'Ana Ficticia',
    )
  })

  it('takes what follows the name in the title as description', () => {
    const entry = one('DTSTART:20270110T120000Z', 'SUMMARY:Ana-María Demo, 600112233 - mandala')

    expect([entry.name, entry.phone, entry.description]).toEqual([
      'Ana-María Demo',
      '+34600112233',
      'mandala',
    ])
  })

  it('reads the phone from the location and drops HTML from the description', () => {
    const entry = one(
      'DTSTART:20270110T120000Z',
      'SUMMARY:Ana Demo',
      'LOCATION:600 11 22 33',
      'DESCRIPTION:<p>Flor<br>en la muñeca</p>',
    )

    expect([entry.phone, entry.description]).toEqual(['+34600112233', 'Flor · en la muñeca'])
  })

  it('does not choose between two different phones', () => {
    expect(one('DTSTART:20270110T120000Z', 'SUMMARY:Ana 600112233 / 611223344').phone).toBe('')
  })

  it.each([
    ['recurring', ['DTSTART:20270110T120000Z', 'RRULE:FREQ=WEEKLY']],
    ['cancelled', ['DTSTART:20270110T120000Z', 'STATUS:CANCELLED']],
    ['bad-time', ['DTSTART;TZID=Europe/Madrid:20270328T023000']],
    ['bad-time', ['DTSTART;TZID=Romance Standard Time:20270110T120000']],
    ['bad-time', []],
  ])('lists a %s event without importing it', (skipped, lines) => {
    expect(one(...lines).skipped).toBe(skipped)
  })

  it('tells apart the occurrences of one event', () => {
    const moved = one('DTSTART:20270110T120000Z', 'RECURRENCE-ID:20270110T100000Z')

    expect(moved.key).not.toBe(one('DTSTART:20270110T120000Z').key)
  })

  it.each([
    'SUMMARY:Tattoo Ana',
    'SUMMARY:Ana TATTOOS',
    'SUMMARY:Ana, tatto',
    'SUMMARY:Tatú Ana',
    'DESCRIPTION:<p>Tatuaje de flor</p>',
    'DESCRIPTION:Dos tatuajes',
    'DESCRIPTION:Reserva 50 € del tattoo',
  ])('takes an event that refers to a tattoo (%s)', (line) => {
    const entry = one('DTSTART:20270110T120000Z', line)

    expect([entry.tattoo, entry.skipped]).toEqual([true, null])
  })

  it.each(['SUMMARY:Ana, antebrazo', 'SUMMARY:Tatum Demo', 'DESCRIPTION:Reserva 50 €'])(
    'cannot tell whether an event without either word is a tattoo (%s)',
    (line) => {
      const entry = one('DTSTART:20270110T120000Z', line)

      expect([entry.tattoo, entry.skipped]).toEqual([false, null])
    },
  )

  it.each([
    ['DTSTART:20270110T120000Z', 'SUMMARY:RESERVATION Ana'],
    ['DTSTART:20270110T120000Z', 'SUMMARY:Ana', 'DESCRIPTION:Reservations'],
    ['DTSTART:20270110T120000Z', 'SUMMARY:Tattoo Ana', 'DESCRIPTION:Reservation'],
    // The reason must not ask for it to be added by hand.
    ['DTSTART;VALUE=DATE:20270110', 'SUMMARY:Reservation Ana'],
  ])('leaves a reservation out (%s)', (...lines) => {
    expect(one(...lines).skipped).toBe('reservation')
  })

  it.each([
    ['tattoo angel', 'angel', ''],
    ['Tatuaje de Ángel 600112233', 'Ángel', ''],
    ['Tattoo - Ana', 'Ana', ''],
    ['Ana Demo tatú', 'Ana Demo', ''],
    ['Ana Demo - tattoo mandala', 'Ana Demo', 'tattoo mandala'],
    ['Tattoo', '', ''],
  ])('leaves the tattoo words out of the name (%s)', (title, name, description) => {
    const entry = one('DTSTART:20270110T120000Z', `SUMMARY:${title}`)

    expect([entry.name, entry.description, entry.tattoo]).toEqual([name, description, true])
  })

  it('refuses a file that is not a calendar', () => {
    expect(() => parseCalendar('name,phone')).toThrow()
  })
})
