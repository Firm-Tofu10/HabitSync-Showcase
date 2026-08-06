import { describe, expect, it } from 'vitest'

import { deriveReviewPeriod, startOfQuarter, startOfYear } from './review-period'

describe('deriveReviewPeriod', () => {
  it('derives weekly boundaries from calendar week utilities', () => {
    expect(deriveReviewPeriod('weekly', '2026-07-10', 'UTC')).toEqual({
      horizon: 'weekly',
      referenceDate: '2026-07-10',
      periodStartDateKey: '2026-07-06',
      periodEndDateKey: '2026-07-10',
      timezone: 'UTC',
    })
  })

  it('derives monthly boundaries from start of month', () => {
    expect(deriveReviewPeriod('monthly', '2026-07-10')).toMatchObject({
      horizon: 'monthly',
      periodStartDateKey: '2026-07-01',
      periodEndDateKey: '2026-07-10',
    })
  })

  it('derives quarterly and yearly boundaries', () => {
    expect(startOfQuarter('2026-07-10')).toBe('2026-07-01')
    expect(startOfYear('2026-07-10')).toBe('2026-01-01')
    expect(deriveReviewPeriod('quarterly', '2026-07-10').periodStartDateKey).toBe('2026-07-01')
    expect(deriveReviewPeriod('yearly', '2026-07-10').periodStartDateKey).toBe('2026-01-01')
  })
})
