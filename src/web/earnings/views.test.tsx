import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PeriodCard, periodDate } from './views'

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
