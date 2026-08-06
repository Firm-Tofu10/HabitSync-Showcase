import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

/** Reads deterministic expectation evaluation — no duplicated health logic. */
export function isHabitExpectationImpossible(summary: HabitPlatformSummary): boolean {
  return summary.habitHealth?.expectationEvaluation?.state === 'impossible'
}

export function resolveFocusPlanningPeriodLabel(
  summary: HabitPlatformSummary,
  expectation?: HabitExpectation
): string {
  const evaluation = summary.habitHealth?.expectationEvaluation

  if (evaluation?.useWeeklyCadence || expectation?.frequency === 'weekly') {
    return PRESENTATION_TERMINOLOGY.needsPlanningNextWeek
  }

  if (expectation?.frequency === 'workdays') {
    return PRESENTATION_TERMINOLOGY.needsPlanningNextWorkPeriod
  }

  return PRESENTATION_TERMINOLOGY.needsPlanningNextPeriod
}

export function resolveFocusPlanningSectionLabel(
  periodLabels: readonly string[]
): string {
  if (periodLabels.length === 0) {
    return PRESENTATION_TERMINOLOGY.needsPlanningNextPeriod
  }

  const unique = new Set(periodLabels)
  if (unique.size === 1) {
    return periodLabels[0]!
  }

  return PRESENTATION_TERMINOLOGY.needsPlanningNextPeriod
}

export function resolveFocusPlanningHeadline(
  summary: HabitPlatformSummary,
  expectation?: HabitExpectation
): string {
  const evaluation = summary.habitHealth?.expectationEvaluation

  if (evaluation?.useWeeklyCadence || expectation?.frequency === 'weekly') {
    return 'Weekly target can no longer be completed this week.'
  }

  if (expectation?.frequency === 'workdays') {
    return 'Workday target can no longer be completed this period.'
  }

  if (expectation?.frequency === 'daily') {
    return "Today's expectation can no longer be completed."
  }

  return 'Expectation can no longer be completed this period.'
}

export function resolveFocusPlanningGuidance(
  summary: HabitPlatformSummary,
  expectation?: HabitExpectation
): string {
  const evaluation = summary.habitHealth?.expectationEvaluation

  if (evaluation?.useWeeklyCadence || expectation?.frequency === 'weekly') {
    return "This week's expectation can no longer be completed. Plan for a stronger start next week."
  }

  if (expectation?.frequency === 'workdays') {
    return 'This work period can no longer be completed. Plan for a stronger start next period.'
  }

  return 'This habit period can no longer be completed. Plan for a stronger start next period.'
}
