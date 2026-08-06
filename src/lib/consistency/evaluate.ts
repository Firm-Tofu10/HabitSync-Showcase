import { startOfMonth } from '@/lib/human-performance/training-dates'

import { filterDatesInCalendarWeek } from './calendar-week'
import {
  averageGapDays,
  computeGapsInWindow,
  daysSinceLastActive,
  resolveLastActiveDate,
} from './gaps'
import { buildConsistencyEvidence } from './evidence'
import { computeConsistencyConfidence } from './confidence'
import {
  attendanceRate,
  computeLongTermConsistencyScore,
  uniqueSortedDates,
} from './rates'
import { evaluateExpectationStreak } from './expectation-streak'
import { computeConsistencyStreak, computeLongestStreak } from './streak'
import {
  CONSISTENCY_ENGINE_VERSION,
  type ConsistencyEvaluationContext,
  type ConsistencyResult,
  type ConsistencyStreakResult,
  type HabitConsistencySignals,
  type StreakVariantResult,
} from './types'

function resolveActiveDateKeys(signals: HabitConsistencySignals): string[] {
  const source = signals.activeDateKeys ?? signals.performedDateKeys
  return uniqueSortedDates(source)
}

function countActiveInRange(
  activeDates: string[],
  rangeStart: string,
  rangeEnd: string
): number {
  return activeDates.filter((date) => date >= rangeStart && date <= rangeEnd).length
}

function evaluateStreakVariants(
  variants: HabitConsistencySignals['streakVariants'],
  referenceDate: string,
  requireToday: boolean,
  maxFallbackGapDays: number | undefined,
  vacationDateKeys: string[] | undefined
): StreakVariantResult[] | undefined {
  if (!variants || variants.length === 0) {
    return undefined
  }

  return variants.map((variant) => ({
    id: variant.id,
    labelKey: variant.labelKey,
    currentStreak: computeConsistencyStreak(uniqueSortedDates(variant.activeDateKeys), {
      referenceDate,
      requireToday,
      maxFallbackGapDays,
      vacationDateKeys,
    }),
    longestStreak: computeLongestStreak(uniqueSortedDates(variant.activeDateKeys), {
      vacationDateKeys,
    }),
  }))
}

function evaluateCanonicalStreak(
  context: ConsistencyEvaluationContext,
  signals: HabitConsistencySignals,
  activeDateKeys: string[]
): ConsistencyStreakResult | undefined {
  if (!context.expectationWindow) {
    return undefined
  }

  // Success evidence may differ from Active Streak's activity evidence
  // (Contract C3) — e.g. water's daily goal-met days vs. any logged day.
  const evidenceDateKeys = signals.expectationEvidenceDateKeys
    ? uniqueSortedDates(signals.expectationEvidenceDateKeys)
    : activeDateKeys

  const result = evaluateExpectationStreak(evidenceDateKeys, {
    referenceDate: context.referenceDate,
    frequency: context.expectationWindow.frequency,
    targetCount: context.expectationWindow.targetCount,
    vacationDateKeys: signals.vacationDateKeys,
  })

  return {
    frequency: result.frequency,
    targetCount: result.targetCount,
    currentStreak: result.currentStreak,
    longestStreak: result.longestStreak,
    currentWindowSatisfied: result.currentWindowSatisfied,
    currentWindowProgressCount: result.currentWindowProgressCount,
    vacationWindowsExcluded: result.vacationWindowsExcluded,
  }
}

/**
 * Deterministic Consistency Engine — performed-day rhythm evaluation.
 * Spec: docs/architecture/system-specifications/consistency.md
 */
export function evaluateConsistency(
  context: ConsistencyEvaluationContext,
  signals: HabitConsistencySignals
): ConsistencyResult {
  const { referenceDate, intendedFrequency, requireToday = false, maxFallbackGapDays } = context
  const performedDateKeys = uniqueSortedDates(signals.performedDateKeys)
  const activeDateKeys = resolveActiveDateKeys(signals)
  const activeSet = new Set(activeDateKeys)

  const vacationDateKeys = signals.vacationDateKeys
  const currentStreak = computeConsistencyStreak(activeDateKeys, {
    referenceDate,
    requireToday,
    maxFallbackGapDays,
    vacationDateKeys,
  })
  const longestStreak = computeLongestStreak(activeDateKeys, { vacationDateKeys })

  const attendanceRate7d = attendanceRate(activeSet, referenceDate, 7, intendedFrequency)
  const attendanceRate30d = attendanceRate(activeSet, referenceDate, 30, intendedFrequency)
  const attendanceRate90d = attendanceRate(activeSet, referenceDate, 90, intendedFrequency)
  const longTermConsistencyScore = computeLongTermConsistencyScore(
    attendanceRate7d,
    attendanceRate30d,
    attendanceRate90d
  )

  const activeDaysThisWeek = filterDatesInCalendarWeek(activeDateKeys, referenceDate).length
  const monthStart = startOfMonth(referenceDate)
  const activeDaysThisMonth = countActiveInRange(
    activeDateKeys,
    monthStart,
    referenceDate
  )

  const gaps30d = computeGapsInWindow(activeDateKeys, referenceDate, 30)
  const longestGapDays30d =
    gaps30d.length > 0
      ? Math.max(...gaps30d)
      : daysSinceLastActive(resolveLastActiveDate(activeDateKeys, referenceDate), referenceDate) ??
        0

  const lastActiveDate = resolveLastActiveDate(activeDateKeys, referenceDate)
  const daysSinceLast = daysSinceLastActive(lastActiveDate, referenceDate)

  const streakVariants = evaluateStreakVariants(
    signals.streakVariants,
    referenceDate,
    requireToday,
    maxFallbackGapDays,
    vacationDateKeys
  )

  const consistencyStreak = evaluateCanonicalStreak(context, signals, activeDateKeys)

  const confidence = computeConsistencyConfidence(activeDateKeys, referenceDate)

  const withoutEvidence: Omit<ConsistencyResult, 'evidence'> = {
    habitId: context.habitId,
    archetypeId: context.archetypeId,
    referenceDate,
    currentStreak,
    longestStreak,
    attendanceRate7d,
    attendanceRate30d,
    attendanceRate90d,
    longTermConsistencyScore,
    activeDaysThisWeek,
    activeDaysThisMonth,
    averageGapDays: averageGapDays(activeDateKeys),
    longestGapDays30d,
    daysSinceLastActive: daysSinceLast,
    lastActiveDate,
    streakVariants,
    consistencyStreak,
    confidence,
    engineVersion: CONSISTENCY_ENGINE_VERSION,
  }

  return {
    ...withoutEvidence,
    evidence: buildConsistencyEvidence(context, signals, withoutEvidence),
  }
}
