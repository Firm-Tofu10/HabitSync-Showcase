import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import type { StudySessionEntry } from '@/lib/learning/types'
import type { WaterIntakeEntry } from '@/lib/water-intake/types'

import { evaluateAimTrainingConsistency } from './aim'
import { evaluateLearningConsistency } from './learning'
import { evaluateWaterIntakeConsistency } from './water'

const REFERENCE_DATE = '2026-07-12' // Sunday
const HABIT_ID = 'habit-1'

function weeklyExpectation(targetCount: number): HabitExpectation {
  return { frequency: 'weekly', targetCount, deliberatePractice: false, priority: 'low' }
}

function dailyExpectation(targetCount = 1): HabitExpectation {
  return { frequency: 'daily', targetCount, deliberatePractice: false, priority: 'low' }
}

function waterEntry(date: string, amountOz: number): WaterIntakeEntry {
  return { logId: `w-${date}`, date, performedAt: `${date}T08:00:00.000Z`, loggedAt: null, amountOz }
}

function studySession(date: string, durationMinutes = 30): StudySessionEntry {
  return {
    logId: `s-${date}`,
    date,
    performedAt: `${date}T08:00:00.000Z`,
    loggedAt: null,
    durationMinutes,
    topic: 'Practice',
    lessonCompleted: true,
    projectWork: false,
  }
}

describe('adapter expectation-window composition — aim/learning/water', () => {
  it('aim adapter omits consistencyStreak when no expectation is configured (backward compatible)', () => {
    const result = evaluateAimTrainingConsistency({
      habitId: HABIT_ID,
      logs: [buildLogDisplayRecord({ logId: 'l1', date: REFERENCE_DATE })],
      referenceDate: REFERENCE_DATE,
    })

    expect(result.consistencyStreak).toBeUndefined()
  })

  it('aim adapter preserves daily opportunity streak when today is not yet logged', () => {
    const logs = [
      buildLogDisplayRecord({ logId: 'l1', date: '2026-07-24' }),
      buildLogDisplayRecord({ logId: 'l2', date: '2026-07-25' }),
      buildLogDisplayRecord({ logId: 'l3', date: '2026-07-26' }),
    ]

    const result = evaluateAimTrainingConsistency({
      habitId: HABIT_ID,
      logs,
      referenceDate: '2026-07-27',
      expectation: dailyExpectation(1),
    })

    expect(result.consistencyStreak).toMatchObject({
      frequency: 'daily',
      currentStreak: 3,
      currentWindowSatisfied: false,
    })
    // Active Streak still applies ADR-002 today-inactive fallback independently.
    expect(result.currentStreak).toBe(3)
  })

  it('aim adapter wires a configured weekly expectation into the canonical Streak', () => {
    const logs = [
      buildLogDisplayRecord({ logId: 'l1', date: '2026-07-06' }),
      buildLogDisplayRecord({ logId: 'l2', date: '2026-07-08' }),
      buildLogDisplayRecord({ logId: 'l3', date: '2026-07-13' }),
    ]

    const result = evaluateAimTrainingConsistency({
      habitId: HABIT_ID,
      logs,
      referenceDate: '2026-07-13',
      expectation: weeklyExpectation(2),
    })

    expect(result.consistencyStreak).toMatchObject({
      frequency: 'weekly',
      targetCount: 2,
      currentWindowSatisfied: false,
    })
  })

  it('learning adapter wires a daily session expectation into the canonical Streak', () => {
    const sessions = [
      studySession('2026-07-10'),
      studySession('2026-07-11'),
      studySession('2026-07-12'),
    ]

    const result = evaluateLearningConsistency({
      habitId: HABIT_ID,
      sessions,
      referenceDate: REFERENCE_DATE,
      expectation: dailyExpectation(1),
    })

    expect(result.consistencyStreak).toMatchObject({
      frequency: 'daily',
      targetCount: 1,
      currentStreak: 3,
      currentWindowSatisfied: true,
    })
  })

  it('learning adapter leaves consistencyStreak undefined for weekly-minute (Boot.dev-style) expectations', () => {
    const sessions = [studySession('2026-07-10', 60), studySession('2026-07-11', 60)]

    const result = evaluateLearningConsistency({
      habitId: HABIT_ID,
      sessions,
      referenceDate: REFERENCE_DATE,
      expectation: weeklyExpectation(120),
    })

    expect(result.consistencyStreak).toBeUndefined()
  })

  it('water adapter uses goal-met evidence (success) for the Streak, distinct from any-logged-day evidence (Active Streak)', () => {
    const entries = [
      waterEntry('2026-07-10', 64), // met
      waterEntry('2026-07-11', 32), // logged, but under the 64oz goal
      waterEntry('2026-07-12', 70), // met
    ]

    const result = evaluateWaterIntakeConsistency({
      habitId: HABIT_ID,
      entries,
      dailyGoalOz: 64,
      referenceDate: REFERENCE_DATE,
      expectation: dailyExpectation(1),
    })

    // Active Streak counts every logged day, including the under-goal day.
    expect(result.currentStreak).toBe(3)
    // Canonical Streak only counts goal-met days — the under-goal day breaks it.
    expect(result.consistencyStreak?.currentStreak).toBe(1)
    expect(result.consistencyStreak?.currentWindowSatisfied).toBe(true)
  })

  it('water adapter treats vacation days as transparent for the canonical Streak without fabricating evidence', () => {
    const entries = [waterEntry('2026-07-08', 64), waterEntry('2026-07-12', 64)]
    // 2026-07-09..11 is a vacation gap — no entries recorded, none fabricated.
    const vacationDateKeys = ['2026-07-09', '2026-07-10', '2026-07-11']

    const result = evaluateWaterIntakeConsistency({
      habitId: HABIT_ID,
      entries,
      dailyGoalOz: 64,
      referenceDate: REFERENCE_DATE,
      expectation: dailyExpectation(1),
      vacationDateKeys,
    })

    expect(result.consistencyStreak?.currentStreak).toBe(2)
    expect(result.consistencyStreak?.vacationWindowsExcluded).toBe(3)
    // Active Streak pauses across vacation days (Contract C9) — 2 logged days bridged.
    expect(result.currentStreak).toBe(2)
  })
})
