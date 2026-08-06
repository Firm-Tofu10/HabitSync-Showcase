import { describe, expect, it } from 'vitest'

import {
  BACKDATE_WINDOW_DAYS,
  PerformedDateValidationError,
  backdateBounds,
  performedAtFromDateKey,
  resolvePerformedAt,
  resolvePerformedDateKey,
  validatePerformedDateKey,
} from './timestamps'

const REF = '2026-07-06'

describe('validatePerformedDateKey', () => {
  it('accepts today as performed date', () => {
    expect(validatePerformedDateKey(REF, REF)).toEqual({
      performedDateKey: REF,
      performedAt: performedAtFromDateKey(REF),
    })
  })

  it('accepts yesterday within the backdate window', () => {
    expect(validatePerformedDateKey('2026-07-05', REF).performedDateKey).toBe(
      '2026-07-05'
    )
  })

  it('accepts a date 10 days ago', () => {
    expect(validatePerformedDateKey('2026-06-26', REF).performedDateKey).toBe(
      '2026-06-26'
    )
  })

  it('rejects dates older than the backdate window', () => {
    expect(() => validatePerformedDateKey('2026-06-21', REF)).toThrow(
      PerformedDateValidationError
    )
    expect(() => validatePerformedDateKey('2026-06-21', REF)).toThrow(
      `${BACKDATE_WINDOW_DAYS} days`
    )
  })

  it('rejects future dates', () => {
    expect(() => validatePerformedDateKey('2026-07-07', REF)).toThrow(
      PerformedDateValidationError
    )
    expect(() => validatePerformedDateKey('2026-07-07', REF)).toThrow(
      'Future dates'
    )
  })
})

describe('backdateBounds', () => {
  it('allows 14 inclusive days ending on the reference date', () => {
    const { min, max } = backdateBounds(REF)
    expect(max).toBe(REF)
    expect(min).toBe('2026-06-23')
    expect(validatePerformedDateKey(min, REF).performedDateKey).toBe(min)
    expect(() => validatePerformedDateKey('2026-06-22', REF)).toThrow()
  })
})

describe('resolvePerformedDateKey', () => {
  it('prefers the date column over session_timestamp day slice', () => {
    expect(
      resolvePerformedDateKey({
        date: '2026-07-06',
        session_timestamp: '2026-07-07T02:00:00.000Z',
      })
    ).toBe('2026-07-06')
  })

  it('uses session_timestamp day when date is absent', () => {
    expect(
      resolvePerformedDateKey({
        date: null,
        session_timestamp: '2026-07-06T18:30:00.000Z',
      })
    ).toBe('2026-07-06')
  })
})

describe('resolvePerformedAt', () => {
  it('uses noon UTC on the date column when session_timestamp disagrees with date', () => {
    expect(
      resolvePerformedAt({
        date: '2026-07-06',
        session_timestamp: '2026-07-07T02:00:00.000Z',
      })
    ).toBe(performedAtFromDateKey('2026-07-06'))
  })

  it('keeps session_timestamp when it matches the date column day', () => {
    const timestamp = '2026-07-06T18:30:00.000Z'
    expect(
      resolvePerformedAt({
        date: '2026-07-06',
        session_timestamp: timestamp,
      })
    ).toBe(timestamp)
  })
})
