import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { chartScale, PeriodCard, periodDate, YearCard } from './views'

const card = (props: Partial<Parameters<typeof PeriodCard>[0]> = {}) =>
  renderToStaticMarkup(
    <PeriodCard
      period="week"
      date="2027-01-06"
      back={0}
      earnings={{ totalCents: 20_050, completed: 2, unpriced: 0 }}
      onMove={() => {}}
      {...props}
    />,
  )

describe('PeriodCard', () => {
  it('shows the total in euros, its period and how many appointments it adds', () => {
    const markup = card()

    expect(markup).toContain('200,50 €')
    expect(markup).toContain('2 citas realizadas')
    expect(markup).toContain('2027')
    expect(markup).not.toContain('sin precio')
  })

  it.each([
    [1, '1 cita sin precio: el total no la incluye.'],
    [3, '3 citas sin precio: el total no las incluye.'],
  ])('warns that %s appointments without a price are not in the total', (unpriced, warning) => {
    expect(card({ earnings: { totalCents: 0, completed: unpriced, unpriced } })).toContain(warning)
  })

  it('moves to later periods only up to the current one', () => {
    const next = /<button[^>]*aria-label="Mes siguiente"[^>]*>/

    expect(card({ period: 'month', back: 0 }).match(next)![0]).toContain('disabled')
    expect(card({ period: 'month', back: 1 }).match(next)![0]).not.toContain('disabled')
    expect(card({ period: 'month' })).toContain('aria-label="Mes anterior"')
  })

  it('shows no amount until the total arrives', () => {
    expect(card({ earnings: null })).not.toContain('€')
  })
})

describe('periodDate', () => {
  it('goes back whole weeks and months from today', () => {
    expect(periodDate('week', '2027-01-06', 0)).toBe('2027-01-06')
    expect(periodDate('week', '2027-01-06', 2)).toBe('2026-12-23')
    expect(periodDate('month', '2027-03-31', 1)).toBe('2027-02-28')
  })
})

const yearCard = (props: Partial<Parameters<typeof YearCard>[0]> = {}) =>
  renderToStaticMarkup(
    <YearCard
      date="2027-03-10"
      today="2027-03-10"
      back={0}
      earnings={{
        totalCents: 50_050,
        completed: 4,
        unpriced: 1,
        months: [20_050, 0, 30_000, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      }}
      onMove={() => {}}
      {...props}
    />,
  )

describe('YearCard', () => {
  it('shows the year, its total and what the total leaves out', () => {
    const markup = yearCard()

    expect(markup).toContain('2027')
    expect(markup).toContain('500,50 €')
    expect(markup).toContain('4 citas realizadas')
    expect(markup).toContain('1 cita sin precio: el total no la incluye.')
  })

  it('names every month and its amount, for the ones who cannot see the bars', () => {
    const markup = yearCard()

    expect(markup.match(/<li/g)).toHaveLength(12)
    expect(markup).toContain('aria-label="enero de 2027: 200,50 €"')
    expect(markup).toContain('aria-label="febrero de 2027: 0 €"')
    expect(markup).toContain('aria-label="diciembre de 2027: 0 €"')
  })

  it('marks the current month only in the current year', () => {
    expect(yearCard()).toMatch(/<li[^>]*aria-label="marzo de 2027[^>]*aria-current="date"/)
    expect(yearCard({ date: '2026-03-10', back: 1 })).not.toContain('aria-current')
  })

  it.each([
    ['next to the largest, only the largest', [0, 30_000, 20_000], ['300 €']],
    ['apart from it, both', [30_000, 0, 20_000], ['300 €', '200 €']],
  ])('labels the largest and the current month: %s', (_, first, shown) => {
    const months = [...first, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    const markup = yearCard({ earnings: { totalCents: 50_000, completed: 2, unpriced: 0, months } })

    expect([...markup.matchAll(/<b class="shown">([^<]*)</g)].map((match) => match[1])).toEqual(
      shown,
    )
  })

  it('moves to later years only up to the current one', () => {
    const next = /<button[^>]*aria-label="Año siguiente"[^>]*>/

    expect(yearCard().match(next)![0]).toContain('disabled')
    expect(yearCard({ back: 1 }).match(next)![0]).not.toContain('disabled')
    expect(yearCard()).toContain('aria-label="Año anterior"')
  })

  it('shows no amount and no chart until the total arrives', () => {
    const markup = yearCard({ earnings: null })

    expect(markup).not.toContain('€')
    expect(markup).not.toContain('<li')
  })
})

describe('chartScale', () => {
  it.each([
    [0, [0, 10_000]],
    [8_000, [0, 10_000]],
    [249_000, [0, 100_000, 200_000, 300_000]],
    [400_000, [0, 100_000, 200_000, 300_000, 400_000]],
    [2_063_000, [0, 1_000_000, 2_000_000, 3_000_000]],
  ])('reaches %s cents with at most four round steps', (max, ticks) => {
    expect(chartScale(max)).toEqual(ticks)
  })
})

describe('periodDate of a year', () => {
  it('goes back whole years from today', () => {
    expect(periodDate('year', '2028-02-29', 1)).toBe('2027-02-28')
  })
})
