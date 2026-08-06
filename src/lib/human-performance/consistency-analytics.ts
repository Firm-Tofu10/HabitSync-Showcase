import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import { evaluateAimTrainingConsistency } from '@/lib/consistency/adapters/aim'
import { computeGapsBetweenDates } from '@/lib/consistency/gaps'
import type { ConsistencyResult } from '@/lib/consistency'

import { daysBetween, extractTrainingDates } from './training-dates'

/**
 * Legacy training-frequency profile — distinct from ConsistencyResult and
 * session-context ConsistencyProfile. Retained for Human Performance and
 * activity summary week/month/gap fields until Readiness spec migration (Phase 4).
 *
 * `currentStreak` remains Active Streak (day-based) on this legacy profile.
 * Primary UI Current streak prefers canonical `consistencyStreak` via
 * `resolveCanonicalOrActiveStreak` — this profile is not mutated for that.
 *
 * Rhythm metrics are sourced from the Consistency Engine; recentConsistencyScore
 * remains a legacy composite (not a Consistency output per spec).
 */
export type ConsistencyProfile = {
  currentStreak: number
  trainingDaysThisWeek: number
  trainingDaysThisMonth: number
  averageGapDays: number | null
  longestBreakDays: number
  recentConsistencyScore: number
  lastTrainingDate: string | null
  referenceDate: string
}

export type ConsistencyAnalyticsInput = {
  logs: LogDisplayRecord[]
  referenceDate?: string
  habitId?: string
}

function computeRecentConsistencyScore(input: {
  streak: number
  trainingDaysThisWeek: number
  averageGapDays: number | null
  daysSinceLastTraining: number | null
}): number {
  const streakComponent = (Math.min(input.streak, 7) / 7) * 35
  const weeklyComponent = (Math.min(input.trainingDaysThisWeek, 5) / 5) * 35

  let gapComponent = 0
  if (input.averageGapDays !== null) {
    if (input.averageGapDays <= 1.5) gapComponent = 20
    else if (input.averageGapDays <= 3) gapComponent = 12
    else if (input.averageGapDays <= 7) gapComponent = 5
  }

  let recencyPenalty = 0
  if (input.daysSinceLastTraining !== null && input.daysSinceLastTraining > 3) {
    recencyPenalty = Math.min(25, input.daysSinceLastTraining * 3)
  }

  return Math.round(
    Math.max(0, Math.min(100, streakComponent + weeklyComponent + gapComponent - recencyPenalty))
  )
}

/** Map ConsistencyResult → legacy ConsistencyProfile for downstream consumers. */
export function consistencyResultToProfile(
  result: ConsistencyResult,
  logs: LogDisplayRecord[]
): ConsistencyProfile {
  const trainingDates = extractTrainingDates(logs)
  const gaps = computeGapsBetweenDates(trainingDates)
  const longestBreakDays = gaps.length > 0 ? Math.max(...gaps) : 0
  const daysSinceLastTraining =
    result.lastActiveDate !== null
      ? daysBetween(result.lastActiveDate, result.referenceDate)
      : null

  return {
    currentStreak: result.currentStreak,
    trainingDaysThisWeek: result.activeDaysThisWeek,
    trainingDaysThisMonth: result.activeDaysThisMonth,
    averageGapDays: result.averageGapDays,
    longestBreakDays,
    recentConsistencyScore: computeRecentConsistencyScore({
      streak: result.currentStreak,
      trainingDaysThisWeek: result.activeDaysThisWeek,
      averageGapDays: result.averageGapDays,
      daysSinceLastTraining,
    }),
    lastTrainingDate: result.lastActiveDate,
    referenceDate: result.referenceDate,
  }
}

/**
 * @deprecated Prefer `evaluateAimTrainingConsistency` + `consistencyResultToProfile`.
 * Shim retained for Human Performance and activity summary during Phase 2.
 */
export function buildConsistencyProfile(
  input: ConsistencyAnalyticsInput
): ConsistencyProfile {
  const referenceDate = resolveCalendarReferenceDate(input.referenceDate)
  const result = evaluateAimTrainingConsistency({
    habitId: input.habitId ?? 'legacy',
    logs: input.logs,
    referenceDate,
  })
  return consistencyResultToProfile(result, input.logs)
}
