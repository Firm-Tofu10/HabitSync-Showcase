import { describe, expect, it } from 'vitest'

import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
} from './default-performed-date'
import {
  PerformedDateValidationError,
  backdateBounds,
  validatePerformedDateKey,
} from './timestamps'
import { validateLoggingPerformedDate } from './logging-performed-date'
import type { UserTimeSettings } from './user-time-settings'

const DENVER_4AM: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

/** July 7 @ 1:30 AM Denver = July 7 07:30 UTC */
const BEFORE_CUTOFF_NOW = new Date('2026-07-07T07:30:00.000Z')

describe('default vs calendar today before late-night cutoff', () => {
  it('defaults to yesterday while calendar today remains the actual day', () => {
    expect(getCalendarTodayDateKey(DENVER_4AM, BEFORE_CUTOFF_NOW)).toBe('2026-07-07')
    expect(getDefaultPerformedDate(DENVER_4AM, BEFORE_CUTOFF_NOW)).toBe('2026-07-06')
  })

  it('uses calendar today for picker max, not the default performed date', () => {
    const calendarToday = getCalendarTodayDateKey(DENVER_4AM, BEFORE_CUTOFF_NOW)
    const defaultPerformed = getDefaultPerformedDate(DENVER_4AM, BEFORE_CUTOFF_NOW)
    const bounds = backdateBounds(calendarToday, DENVER_4AM)

    expect(defaultPerformed).toBe('2026-07-06')
    expect(bounds.max).toBe('2026-07-07')
    expect(bounds.max).not.toBe(defaultPerformed)
  })
})

describe('validatePerformedDateKey before cutoff', () => {
  const calendarToday = '2026-07-07'

  it('accepts the default performed date (yesterday)', () => {
    expect(
      validatePerformedDateKey('2026-07-06', calendarToday, DENVER_4AM).performedDateKey
    ).toBe('2026-07-06')
  })

  it('accepts calendar today when user overrides before the cutoff', () => {
    expect(
      validatePerformedDateKey('2026-07-07', calendarToday, DENVER_4AM).performedDateKey
    ).toBe('2026-07-07')
  })

  it('rejects future dates beyond calendar today', () => {
    expect(() =>
      validatePerformedDateKey('2026-07-08', calendarToday, DENVER_4AM)
    ).toThrow(PerformedDateValidationError)
    expect(() =>
      validatePerformedDateKey('2026-07-08', calendarToday, DENVER_4AM)
    ).toThrow('Future dates')
  })

  it('rejects dates older than the 14-day window', () => {
    expect(() =>
      validatePerformedDateKey('2026-06-22', calendarToday, DENVER_4AM)
    ).toThrow(PerformedDateValidationError)
    expect(() =>
      validatePerformedDateKey('2026-06-22', calendarToday, DENVER_4AM)
    ).toThrow('14 days')
  })

  it('fails when validation anchor incorrectly uses the default performed date', () => {
    expect(() =>
      validatePerformedDateKey('2026-07-07', '2026-07-06', DENVER_4AM)
    ).toThrow('Future dates')
  })
})

describe('validatePerformedDateKey after cutoff', () => {
  const afterCutoffNow = new Date('2026-07-07T12:00:00.000Z') // 6:00 AM Denver

  it('defaults and max both equal calendar today', () => {
    expect(getCalendarTodayDateKey(DENVER_4AM, afterCutoffNow)).toBe('2026-07-07')
    expect(getDefaultPerformedDate(DENVER_4AM, afterCutoffNow)).toBe('2026-07-07')
  })
})

describe('validateLoggingPerformedDate', () => {
  it('validates against an explicit calendar-today anchor', () => {
    expect(
      validateLoggingPerformedDate({
        performedDateKey: '2026-07-07',
        calendarTodayDateKey: '2026-07-07',
        timeSettings: DENVER_4AM,
      })
    ).toEqual({
      performedDateKey: '2026-07-07',
      performedAt: '2026-07-07T12:00:00.000Z',
    })
  })
})
