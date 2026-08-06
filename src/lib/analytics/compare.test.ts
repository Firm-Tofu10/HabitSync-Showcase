import { describe, expect, it } from 'vitest'

import { isBetterPerformance, isValidMetricValue } from './compare'

describe('isValidMetricValue', () => {
  it('accepts finite numbers', () => {
    expect(isValidMetricValue(0)).toBe(true)
    expect(isValidMetricValue(94.2)).toBe(true)
  })

  it('rejects non-finite numbers', () => {
    expect(isValidMetricValue(Number.NaN)).toBe(false)
    expect(isValidMetricValue(Number.POSITIVE_INFINITY)).toBe(false)
  })
})

describe('isBetterPerformance', () => {
  it('prefers higher values for higher_better metrics', () => {
    expect(
      isBetterPerformance(
        { value: 9200, date: '2026-05-12', logId: 'log-2' },
        { value: 8000, date: '2026-05-10', logId: 'log-1' },
        'higher_better'
      )
    ).toBe(true)
  })

  it('prefers lower values for lower_better metrics', () => {
    expect(
      isBetterPerformance(
        { value: 8, date: '2026-05-12', logId: 'log-2' },
        { value: 12, date: '2026-05-10', logId: 'log-1' },
        'lower_better'
      )
    ).toBe(true)
  })

  it('prefers the later date when values tie', () => {
    expect(
      isBetterPerformance(
        { value: 9000, date: '2026-05-15', logId: 'log-2' },
        { value: 9000, date: '2026-05-10', logId: 'log-1' },
        'higher_better'
      )
    ).toBe(true)
  })

  it('prefers the later log id when values and dates tie', () => {
    expect(
      isBetterPerformance(
        { value: 9000, date: '2026-05-10', logId: 'log-b' },
        { value: 9000, date: '2026-05-10', logId: 'log-a' },
        'higher_better'
      )
    ).toBe(true)
  })
})
