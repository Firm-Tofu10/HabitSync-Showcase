import { describe, expect, it } from 'vitest'

import { buildActivitySummary } from '@/lib/analytics/activity-summary'
import {
  buildLearningAnalytics,
  computeStudyDayStreak,
  getActiveStudyDates,
  type StudySessionEntry,
} from '@/lib/learning'
import {
  buildDailyWaterTotals,
  buildWaterIntakeAnalytics,
  computeDailyStreak,
  computeLoggingStreak,
  type WaterIntakeEntry,
} from '@/lib/water-intake'

import { computeConsistencyStreak } from './streak'

function studySession(date: string, minutes: number): StudySessionEntry {
  return {
    logId: `${date}`,
    date,
    performedAt: `${date}T12:00:00.000Z`,
    loggedAt: `${date}T18:00:00.000Z`,
    durationMinutes: minutes,
    topic: 'X',
    lessonCompleted: false,
    projectWork: false,
  }
}

function waterEntry(date: string, amountOz: number): WaterIntakeEntry {
  return {
    logId: `${date}-${amountOz}`,
    date,
    performedAt: `${date}T12:00:00.000Z`,
    loggedAt: `${date}T18:00:00.000Z`,
    amountOz,
  }
}

describe('Learning consistency', () => {
  const sessions = [
    studySession('2026-06-01', 30),
    studySession('2026-06-02', 30),
    studySession('2026-06-03', 30),
  ]
  const referenceDate = '2026-06-04' // no study today yet

  it('missing today does not erase the study streak', () => {
    expect(computeStudyDayStreak(sessions, referenceDate)).toBe(3)
  })

  it('consistency calendar active days match the streak active days', () => {
    // The calendar provider marks a day active from raw session dates; the streak
    // uses getActiveStudyDates. Both must describe the same set of days.
    const calendarActiveDays = [...new Set(sessions.map((s) => s.date))].sort()
    expect(getActiveStudyDates(sessions)).toEqual(calendarActiveDays)
  })

  it('dashboard and overview display an identical study streak', () => {
    const analytics = buildLearningAnalytics({
      sessions,
      weeklyStudyGoalMinutes: 200,
      referenceDate,
    })
    // Overview reads analytics.currentForm.studyDayStreak directly.
    const overviewStreak = analytics.currentForm.studyDayStreak
    // Dashboard reads it via the activity summary.
    const dashboard = buildActivitySummary({
      archetypeId: 'learning',
      evaluation: analytics.evaluation,
      studyDayStreak: analytics.currentForm.studyDayStreak,
      sessions,
      referenceDate,
    })
    expect(dashboard.currentStreak).toBe(overviewStreak)
    expect(overviewStreak).toBe(3)
  })
})

describe('Water consistency — logging vs goal streak', () => {
  // Logged every day, but only the first two days met the 64 oz goal — and the
  // goal was missed for the two most recent days (06-03, 06-04), a 2-day gap
  // since the last goal-hit day. Post-ADR-028, that is a genuine miss, not a
  // "haven't hit it yet today" pause, so the bounded fallback (default 1 day)
  // no longer bridges it.
  const entries = [
    waterEntry('2026-06-01', 64),
    waterEntry('2026-06-02', 64),
    waterEntry('2026-06-03', 30),
    waterEntry('2026-06-04', 20), // today: logged but under goal
  ]
  const goalOz = 64
  const referenceDate = '2026-06-04'
  const totals = buildDailyWaterTotals(entries)

  it('logging streak matches the consistency calendar active days', () => {
    const loggingStreak = computeLoggingStreak(totals, referenceDate)
    const loggedDates = [...new Set(entries.map((e) => e.date))] // calendar active days
    expect(loggingStreak).toBe(computeConsistencyStreak(loggedDates, { referenceDate }))
    expect(loggingStreak).toBe(4)
  })

  it('goal streak and logging streak are separate concepts', () => {
    const goalStreak = computeDailyStreak(totals, goalOz, referenceDate)
    const loggingStreak = computeLoggingStreak(totals, referenceDate)
    // Goal streak resets after a genuine 2-day miss (06-03, 06-04); logging
    // streak is unaffected since every day was logged.
    expect(goalStreak).toBe(0)
    expect(loggingStreak).toBeGreaterThan(goalStreak)
  })

  it('coaching exposes both streaks and dashboard uses the logging streak', () => {
    const analytics = buildWaterIntakeAnalytics({ entries, dailyGoalOz: goalOz, referenceDate })
    expect(analytics.coaching.currentStreak).toBe(0) // goal streak (coaching insights) — genuine miss
    expect(analytics.coaching.loggingStreak).toBe(4) // matches calendar / performed dates

    const dashboard = buildActivitySummary({
      archetypeId: 'water_intake',
      coaching: analytics.coaching,
      dailyGoalOz: goalOz,
    })
    expect(dashboard.currentStreak).toBe(analytics.coaching.loggingStreak)
  })

  it('goal streak still bridges exactly one day of "not yet hit today" (bounded fallback)', () => {
    // Goal hit yesterday, not yet hit today — a 1-day gap is within the
    // default maxFallbackGapDays bound and still bridges.
    const bridgingEntries = [
      waterEntry('2026-06-01', 64),
      waterEntry('2026-06-02', 64),
      waterEntry('2026-06-03', 64),
      waterEntry('2026-06-04', 20), // today: under goal
    ]
    const bridgingTotals = buildDailyWaterTotals(bridgingEntries)
    expect(computeDailyStreak(bridgingTotals, goalOz, referenceDate)).toBe(3)
  })

  it('goal streak resets once the gap since the last goal-hit day exceeds the fallback bound', () => {
    expect(computeDailyStreak(totals, goalOz, referenceDate)).toBe(0)
  })
})
