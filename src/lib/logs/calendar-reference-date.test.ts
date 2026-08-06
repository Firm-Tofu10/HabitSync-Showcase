import { describe, expect, it } from 'vitest'

import { resolveCalendarReferenceDate } from './calendar-reference-date'
import { getCalendarTodayDateKey } from './default-performed-date'
import type { UserTimeSettings } from './user-time-settings'

const SETTINGS: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

describe('calendar reference date helpers', () => {
  it('aligns resolveCalendarReferenceDate with getCalendarTodayDateKey', () => {
    const now = new Date('2026-07-07T07:30:00.000Z')

    expect(resolveCalendarReferenceDate(undefined, SETTINGS, now)).toBe(
      getCalendarTodayDateKey(SETTINGS, now)
    )
  })
})
