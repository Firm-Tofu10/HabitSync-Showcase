import { describe, expect, it } from 'vitest'

import { buildLearningAnalytics } from '@/lib/learning'
import { resolveCalendarReferenceDate } from '@/lib/logs'
import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
} from '@/lib/logs/default-performed-date'
import { buildWaterIntakeAnalytics } from '@/lib/water-intake'
import type { UserTimeSettings } from '@/lib/logs/user-time-settings'

const DENVER: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

/** July 7 @ 1:30 AM Denver */
const BEFORE_CUTOFF = new Date('2026-07-07T07:30:00.000Z')

describe('resolveCalendarReferenceDate', () => {
  it('prefers an explicit reference date', () => {
    expect(resolveCalendarReferenceDate('2026-07-07', DENVER, BEFORE_CUTOFF)).toBe(
      '2026-07-07'
    )
  })

  it('uses calendar today from time settings when reference date is omitted', () => {
    expect(resolveCalendarReferenceDate(undefined, DENVER, BEFORE_CUTOFF)).toBe(
      '2026-07-07'
    )
  })

  it('falls back to UTC when no settings or reference are provided', () => {
    expect(resolveCalendarReferenceDate(undefined, undefined, BEFORE_CUTOFF)).toBe(
      '2026-07-07'
    )
  })
})

describe('analytics calendar consistency before cutoff', () => {
  const calendarToday = getCalendarTodayDateKey(DENVER, BEFORE_CUTOFF)
  const defaultPerformed = getDefaultPerformedDate(DENVER, BEFORE_CUTOFF)

  it('calendar today differs from default performed date before cutoff', () => {
    expect(calendarToday).toBe('2026-07-07')
    expect(defaultPerformed).toBe('2026-07-06')
  })

  it('learning hero and daily totals use the same calendar today anchor', () => {
    const sessions = [
      {
        logId: '1',
        date: calendarToday,
        performedAt: `${calendarToday}T12:00:00.000Z`,
        loggedAt: BEFORE_CUTOFF.toISOString(),
        topic: 'TypeScript',
        durationMinutes: 30,
        topicCategory: 'programming' as const,
        lessonCompleted: false,
        projectWork: false,
      },
    ]

    const analytics = buildLearningAnalytics({
      sessions,
      weeklyStudyGoalMinutes: 300,
      referenceDate: calendarToday,
    })

    expect(analytics.snapshot.todayStudyMinutes).toBe(30)
    expect(resolveCalendarReferenceDate(calendarToday, DENVER, BEFORE_CUTOFF)).toBe(
      calendarToday
    )
  })

  it('water hero and chart analytics agree on today intake', () => {
    const entries = [
      {
        logId: 'w1',
        date: calendarToday,
        performedAt: `${calendarToday}T12:00:00.000Z`,
        loggedAt: BEFORE_CUTOFF.toISOString(),
        amountOz: 16,
      },
    ]

    const analytics = buildWaterIntakeAnalytics({
      entries,
      dailyGoalOz: 64,
      referenceDate: calendarToday,
    })

    expect(analytics.coaching.todayIntakeOz).toBe(16)
  })

  it('dashboard and habit pages share the same resolved calendar today', () => {
    const fromHook = getCalendarTodayDateKey(DENVER, BEFORE_CUTOFF)
    const fromResolver = resolveCalendarReferenceDate(fromHook, DENVER, BEFORE_CUTOFF)
    const fromPlatform = resolveCalendarReferenceDate(fromHook)

    expect(fromHook).toBe('2026-07-07')
    expect(fromResolver).toBe(fromHook)
    expect(fromPlatform).toBe(fromHook)
  })
})
