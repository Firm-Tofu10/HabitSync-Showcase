import { describe, expect, it } from 'vitest'

import { getDefaultPerformedDate, getCalendarTodayDateKey } from '@/lib/logs/default-performed-date'
import type { UserTimeSettings } from '@/lib/logs/user-time-settings'

import {
  getPresentationHabitDayReference,
  resolvePresentationReferenceDate,
} from './habit-day-reference'

const settings: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

describe('getPresentationHabitDayReference', () => {
  it('returns yesterday before the habit day cutoff', () => {
    const beforeCutoff = new Date('2026-07-12T08:00:00.000Z') // 2 AM MDT
    expect(getPresentationHabitDayReference(settings, beforeCutoff)).toBe('2026-07-11')
    expect(getCalendarTodayDateKey(settings, beforeCutoff)).toBe('2026-07-12')
  })

  it('returns calendar today after the habit day cutoff', () => {
    const afterCutoff = new Date('2026-07-12T12:00:00.000Z') // 6 AM MDT
    expect(getPresentationHabitDayReference(settings, afterCutoff)).toBe('2026-07-12')
  })

  it('matches getDefaultPerformedDate', () => {
    const now = new Date('2026-07-12T08:00:00.000Z')
    expect(getPresentationHabitDayReference(settings, now)).toBe(
      getDefaultPerformedDate(settings, now)
    )
  })
})

describe('resolvePresentationReferenceDate', () => {
  it('prefers explicit referenceDate', () => {
    expect(
      resolvePresentationReferenceDate({
        referenceDate: '2026-07-10',
        timeSettings: settings,
      })
    ).toBe('2026-07-10')
  })
})
