import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import {
  expectationToWeeklyStudyMinutes,
  isExpectationWindowSatisfied,
  isWeeklyMinuteExpectation,
} from '@/lib/habits/habit-expectation-progress'

import type { HabitHealthResult } from './types'

/** @deprecated Import from `@/lib/habits/habit-expectation-progress` — kept for call-site stability. */
export { isWeeklyMinuteExpectation }

export type ExpectationHealthState =
  | 'satisfied'
  | 'healthy_progress'
  | 'not_due_yet'
  | 'missed'
  | 'impossible'
  | 'unknown'

export type CompletionGroupProtection = {
  groupName: string
  satisfiedByHabitName: string
}

export type ExpectationHealthInput = {
  expectation: HabitExpectation
  /** Session/day count progress for weekly or daily expectations. */
  progressCount: number
  /** Learning weekly minute progress when applicable. */
  weeklyStudyMinutes?: number
  /** Rolling 7-day completion rate for daily expectations. */
  completionRate7d?: number
  /** Whether the habit was active on the reference date. */
  activeToday?: boolean
  completionGroupProtection?: CompletionGroupProtection
}

export type ExpectationHealthEvaluation = {
  state: ExpectationHealthState
  baselineScore: number
  progressCount: number
  targetCount: number
  remainingPossible: number
  progressLabel: string
  suppressDailyRecencyPenalty: boolean
  suppressLegacyAttention: boolean
  useWeeklyCadence: boolean
}

const BASELINE_SCORES: Record<ExpectationHealthState, number> = {
  satisfied: 78,
  healthy_progress: 73,
  not_due_yet: 70,
  missed: 0,
  impossible: 0,
  unknown: 0,
}

export function computeDaysIntoCalendarWeek(referenceDate: string): number {
  const { weekStart } = getCalendarWeekRange(referenceDate)
  const start = new Date(`${weekStart}T12:00:00Z`)
  const ref = new Date(`${referenceDate}T12:00:00Z`)
  return Math.floor((ref.getTime() - start.getTime()) / 86_400_000) + 1
}

export function computeDaysRemainingInWeek(referenceDate: string): number {
  return Math.max(0, 8 - computeDaysIntoCalendarWeek(referenceDate))
}

function resolveWeeklyMinuteTarget(expectation: HabitExpectation): number {
  return expectationToWeeklyStudyMinutes(expectation)
}

function evaluateWeeklySessionExpectation(
  progressCount: number,
  targetCount: number,
  referenceDate: string
): ExpectationHealthState {
  const remainingPossible = computeDaysRemainingInWeek(referenceDate)

  if (isExpectationWindowSatisfied(progressCount, targetCount)) {
    return 'satisfied'
  }

  if (progressCount + remainingPossible < targetCount) {
    return progressCount === 0 ? 'impossible' : 'missed'
  }

  if (progressCount > 0) {
    return 'healthy_progress'
  }

  return 'not_due_yet'
}

function evaluateWeeklyMinuteExpectation(
  actualMinutes: number,
  weeklyTargetMinutes: number,
  referenceDate: string
): ExpectationHealthState {
  // Compare raw minutes via the shared predicate rather than a rounded percent —
  // percent rounding could satisfy a window a hair before the raw minutes do.
  if (isExpectationWindowSatisfied(actualMinutes, weeklyTargetMinutes)) {
    return 'satisfied'
  }

  const remainingPossible = computeDaysRemainingInWeek(referenceDate)
  const dailyPace = weeklyTargetMinutes / 7
  const maxRemainingMinutes = remainingPossible * dailyPace

  if (actualMinutes + maxRemainingMinutes < weeklyTargetMinutes) {
    return actualMinutes === 0 ? 'impossible' : 'missed'
  }

  if (actualMinutes > 0) {
    return 'healthy_progress'
  }

  return 'not_due_yet'
}

function evaluateDailyExpectation(input: ExpectationHealthInput): ExpectationHealthState {
  const { expectation, progressCount, completionRate7d, activeToday } = input
  const rate = completionRate7d ?? 0

  if (activeToday || isExpectationWindowSatisfied(progressCount, expectation.targetCount)) {
    return 'satisfied'
  }

  if (rate >= 0.5) {
    return 'satisfied'
  }

  if (progressCount > 0) {
    return 'healthy_progress'
  }

  return 'not_due_yet'
}

function evaluateWorkdaysExpectation(
  progressCount: number,
  targetCount: number
): ExpectationHealthState {
  if (isExpectationWindowSatisfied(progressCount, targetCount)) {
    return 'satisfied'
  }

  if (progressCount > 0) {
    return 'healthy_progress'
  }

  return 'not_due_yet'
}

/**
 * Deterministic expectation evaluation for Habit Health v2.
 * Expectation satisfaction establishes the health baseline before behavioral refinements.
 */
export function evaluateExpectationHealth(
  input: ExpectationHealthInput,
  referenceDate: string,
  archetypeId: ActivityArchetypeId
): ExpectationHealthEvaluation {
  if (input.completionGroupProtection) {
    return {
      state: 'satisfied',
      baselineScore: 72,
      progressCount: input.progressCount,
      targetCount: input.expectation.targetCount,
      remainingPossible: computeDaysRemainingInWeek(referenceDate),
      progressLabel: `${input.completionGroupProtection.groupName} satisfied through ${input.completionGroupProtection.satisfiedByHabitName}`,
      suppressDailyRecencyPenalty: true,
      suppressLegacyAttention: true,
      useWeeklyCadence: input.expectation.frequency === 'weekly',
    }
  }

  const { expectation } = input
  let state: ExpectationHealthState = 'unknown'
  let progressCount = input.progressCount
  let targetCount = expectation.targetCount
  let progressLabel = `${progressCount} / ${targetCount}`

  if (isWeeklyMinuteExpectation(expectation, archetypeId)) {
    const weeklyTargetMinutes = resolveWeeklyMinuteTarget(expectation)
    const actualMinutes = input.weeklyStudyMinutes ?? progressCount
    progressCount = actualMinutes
    targetCount = weeklyTargetMinutes
    state = evaluateWeeklyMinuteExpectation(actualMinutes, weeklyTargetMinutes, referenceDate)
    progressLabel = `${actualMinutes} / ${weeklyTargetMinutes} min`
  } else if (expectation.frequency === 'weekly') {
    state = evaluateWeeklySessionExpectation(progressCount, targetCount, referenceDate)
    progressLabel = `${progressCount} / ${targetCount} sessions`
  } else if (expectation.frequency === 'daily') {
    state = evaluateDailyExpectation(input)
    progressLabel = `${progressCount} active days this week`
  } else if (expectation.frequency === 'workdays') {
    state = evaluateWorkdaysExpectation(progressCount, targetCount)
    progressLabel = `${progressCount} / ${targetCount} workdays`
  }

  const remainingPossible = computeDaysRemainingInWeek(referenceDate)

  return {
    state,
    baselineScore: BASELINE_SCORES[state],
    progressCount,
    targetCount,
    remainingPossible,
    progressLabel,
    suppressDailyRecencyPenalty: expectation.frequency === 'weekly',
    suppressLegacyAttention:
      state === 'satisfied' ||
      state === 'healthy_progress' ||
      state === 'not_due_yet',
    useWeeklyCadence: expectation.frequency === 'weekly',
  }
}

export function applyCompletionGroupHealthProtection(
  result: HabitHealthResult,
  protection: CompletionGroupProtection
): HabitHealthResult {
  const evaluation = evaluateExpectationHealth(
    {
      expectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'medium',
      },
      progressCount: 0,
      completionGroupProtection: protection,
    },
    result.referenceDate,
    result.archetypeId
  )

  const healthScore = Math.max(result.healthScore, evaluation.baselineScore)
  const healthState =
    healthScore >= 85
      ? 'THRIVING'
      : healthScore >= 70
        ? 'STABLE'
        : healthScore >= 50
          ? 'AT_RISK'
          : healthScore >= 30
            ? 'DECLINING'
            : 'CRITICAL'

  return {
    ...result,
    healthScore,
    healthState,
    expectationEvaluation: evaluation,
    riskIndicators: [],
  }
}

export function applyExpectationBaselineToScore(
  behavioralScore: number,
  evaluation: ExpectationHealthEvaluation
): number {
  if (evaluation.baselineScore <= 0) {
    return behavioralScore
  }

  return Math.max(behavioralScore, evaluation.baselineScore)
}

export function shouldSuppressRiskIndicators(
  evaluation: ExpectationHealthEvaluation | null
): boolean {
  if (!evaluation) {
    return false
  }

  return (
    evaluation.suppressLegacyAttention ||
    evaluation.state === 'not_due_yet'
  )
}
