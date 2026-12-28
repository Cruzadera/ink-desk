import { describe, expect, it } from 'vitest'
import {
  addMonths,
  formatMonth,
  monthGrid,
  formatPrice,
  formatStart,
  parsePrice,
  toStartsAt,
  formatTime,
  isDate,
  studioDate,
  weekOf,
} from './appointments'

describe('start time', () => {
  it('stores Madrid local time as UTC, in winter and in summer', () => {
    expect(toStartsAt('2027-01-04', '17:00')).toBe('2027-01-04T16:00:00.000Z')
    expect(toStartsAt('2027-07-05', '17:00')).toBe('2027-07-05T15:00:00.000Z')
  })

  it('rejects a time skipped by the spring change and takes the first repeated autumn one', () => {
    expect(toStartsAt('2027-03-28', '02:30')).toBeNull()
    expect(toStartsAt('2027-10-31', '02:30')).toBe('2027-10-31T00:30:00.000Z')
  })

  it.each([
    ['2027-02-30', '10:00'],
    ['2027-13-01', '10:00'],
    ['2027-01-04', '24:00'],
    ['2027-01-04', '10:60'],
    ['4/1/2027', '10:00'],
    ['', ''],
  ])('rejects %s %s', (date, time) => {
    expect(toStartsAt(date, time)).toBeNull()
  })

  it('shows the stored time in Madrid', () => {
    expect(formatStart('2027-01-04T16:00:00.000Z')).toBe('lunes, 4 de enero de 2027, 17:00')
  })
})

describe('price', () => {
  it('reads euros as cents, and nothing as no price', () => {
    expect(parsePrice(' ')).toBeNull()
    expect(parsePrice('120')).toBe(12000)
    expect(parsePrice('80,5')).toBe(8050)
    expect(parsePrice('19.99 €')).toBe(1999)
    expect(parsePrice('0')).toBe(0)
  })

  it.each(['-5', '1,234', 'gratis', '1.200,50', '99999999'])('rejects %s', (typed) => {
    expect(parsePrice(typed)).toBeUndefined()
  })

  it('shows the saved price unchanged', () => {
    expect(formatPrice(12000)).toBe('120 €')
    expect(formatPrice(8050)).toBe('80,50 €')
    expect(formatPrice(null)).toBe('Sin precio')
  })
})

describe('studio calendar', () => {
  it('places an instant on the day of the studio, not of UTC', () => {
    expect(studioDate('2027-01-04T23:30:00.000Z')).toBe('2027-01-05')
  })

  it('shows the start time on both sides of a clock change', () => {
    expect(formatTime(toStartsAt('2027-03-27', '10:00')!)).toBe('10:00')
    expect(formatTime(toStartsAt('2027-03-28', '10:00')!)).toBe('10:00')
    expect(formatTime(toStartsAt('2026-10-25', '10:00')!)).toBe('10:00')
  })

  it.each([
    ['2027-03-28', '2027-03-22', '2027-03-28'],
    ['2026-10-25', '2026-10-19', '2026-10-25'],
    ['2027-01-01', '2026-12-28', '2027-01-03'],
  ])('gives the week, Monday first, of %s', (date, monday, sunday) => {
    const week = weekOf(date)
    expect(week).toHaveLength(7)
    expect([week[0], week[6]]).toEqual([monday, sunday])
  })

  it.each([
    ['2027-01-15', '2026-12-28', '2027-01-31', 35],
    ['2027-03-28', '2027-03-01', '2027-04-04', 35],
    ['2026-10-01', '2026-09-28', '2026-11-01', 35],
    ['2027-02-10', '2027-02-01', '2027-02-28', 28],
    ['2027-08-31', '2027-07-26', '2027-09-05', 42],
  ])('gives the whole weeks of the month of %s', (date, first, last, days) => {
    const grid = monthGrid(date)
    expect([grid[0], grid.at(-1), new Set(grid).size]).toEqual([first, last, days])
  })

  it('moves by months, keeping the day when the month has it', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2027-01-04', -1)).toBe('2026-12-04')
    expect(addMonths('2026-12-31', 1)).toBe('2027-01-31')
    expect(formatMonth('2027-01-04')).toBe('enero de 2027')
  })

  it('tells a date from any other text', () => {
    expect(['2027-02-28', '2027-02-29', 'mañana'].map(isDate)).toEqual([true, false, false])
  })
})
