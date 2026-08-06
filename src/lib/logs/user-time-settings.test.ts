import { describe, expect, it } from 'vitest'

import {
  calendarTodayFromProfile,
  DEFAULT_PREVIOUS_DAY_CUTOFF,
  normalizePreviousDayCutoffTime,
  userTimeSettingsFromProfile,
} from './user-time-settings'

const DENVER = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

describe('calendarTodayFromProfile', () => {
  it('resolves calendar today from saved profile without React', () => {
    const now = new Date('2026-07-07T07:30:00.000Z') // 1:30 AM Denver
    expect(calendarTodayFromProfile(DENVER, { now })).toBe('2026-07-07')
  })

  it('falls back to browser timezone when profile is absent', () => {
    expect(
      calendarTodayFromProfile(null, {
        fallbackTimezone: 'America/Denver',
        now: new Date('2026-07-07T07:30:00.000Z'),
      })
    ).toBe('2026-07-07')
  })
})

describe('normalizePreviousDayCutoffTime', () => {
  it('defaults empty values to midnight', () => {
    expect(normalizePreviousDayCutoffTime(undefined)).toBe(DEFAULT_PREVIOUS_DAY_CUTOFF)
    expect(normalizePreviousDayCutoffTime('')).toBe(DEFAULT_PREVIOUS_DAY_CUTOFF)
  })

  it('normalizes single-digit hours', () => {
    expect(normalizePreviousDayCutoffTime('2:30')).toBe('02:30')
  })

  it('rejects invalid values', () => {
    expect(normalizePreviousDayCutoffTime('25:00')).toBe(DEFAULT_PREVIOUS_DAY_CUTOFF)
    expect(normalizePreviousDayCutoffTime('bad')).toBe(DEFAULT_PREVIOUS_DAY_CUTOFF)
  })
})

describe('userTimeSettingsFromProfile', () => {
  it('uses saved timezone and cutoff', () => {
    expect(
      userTimeSettingsFromProfile({
        timezone: 'America/Denver',
        previousDayCutoffTime: '01:30',
      })
    ).toEqual({
      timezone: 'America/Denver',
      previousDayCutoffTime: '01:30',
    })
  })

  it('falls back to browser timezone only when timezone is not saved', () => {
    expect(
      userTimeSettingsFromProfile(
        { previousDayCutoffTime: '03:00' },
        { fallbackTimezone: 'America/Chicago' }
      )
    ).toEqual({
      timezone: 'America/Chicago',
      previousDayCutoffTime: '03:00',
    })
  })
})
