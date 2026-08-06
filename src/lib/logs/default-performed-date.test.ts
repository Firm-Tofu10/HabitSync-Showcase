import { describe, expect, it } from 'vitest'

import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
} from './default-performed-date'
import type { UserTimeSettings } from './user-time-settings'

const DENVER: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '02:00',
}

describe('getCalendarTodayDateKey', () => {
  it('returns the calendar date in the user timezone', () => {
    // 2026-07-06 07:30 UTC = 2026-07-06 01:30 MDT
    const now = new Date('2026-07-06T07:30:00.000Z')
    expect(getCalendarTodayDateKey(DENVER, now)).toBe('2026-07-06')
  })

  it('rolls the calendar date when UTC crosses midnight before the user timezone', () => {
    // 2026-07-06 05:30 UTC = 2026-07-05 23:30 MDT
    const now = new Date('2026-07-06T05:30:00.000Z')
    expect(getCalendarTodayDateKey(DENVER, now)).toBe('2026-07-05')
  })
})

describe('getDefaultPerformedDate', () => {
  it('defaults to yesterday when local time is before the cutoff', () => {
    const now = new Date('2026-07-06T07:30:00.000Z') // 01:30 MDT
    expect(getDefaultPerformedDate(DENVER, now)).toBe('2026-07-05')
  })

  it('defaults to today when local time is at or after the cutoff', () => {
    const now = new Date('2026-07-06T08:00:00.000Z') // 02:00 MDT
    expect(getDefaultPerformedDate(DENVER, now)).toBe('2026-07-06')
  })

  it('defaults to today at midnight when cutoff is 00:00', () => {
    const settings: UserTimeSettings = {
      timezone: 'America/Denver',
      previousDayCutoffTime: '00:00',
    }
    const now = new Date('2026-07-06T06:00:00.000Z') // 00:00 MDT
    expect(getDefaultPerformedDate(settings, now)).toBe('2026-07-06')
  })

  it('supports custom cutoff times such as 01:30', () => {
    const settings: UserTimeSettings = {
      timezone: 'America/New_York',
      previousDayCutoffTime: '01:30',
    }
    // 2026-07-06 05:00 UTC = 2026-07-06 01:00 EDT (before cutoff)
    expect(getDefaultPerformedDate(settings, new Date('2026-07-06T05:00:00.000Z'))).toBe(
      '2026-07-05'
    )
    // 2026-07-06 05:30 UTC = 2026-07-06 01:30 EDT (at cutoff)
    expect(getDefaultPerformedDate(settings, new Date('2026-07-06T05:30:00.000Z'))).toBe(
      '2026-07-06'
    )
  })
})
