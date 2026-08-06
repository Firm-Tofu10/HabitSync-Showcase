import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import {
  isExpectationWindowSatisfied,
  resolveCanonicalWindowSatisfaction,
} from '@/lib/habits/habit-expectation-progress'

import { hasDashboardLoggedToday } from './dashboard-portfolio-groups'
import { hasHabitDayRequirementsComplete } from './habit-day-requirement-presentation'
import { PRESENTATION_TERMINOLOGY } from './terminology'

export type ExpectationSatisfactionContext = {
  expectation?: HabitExpectation
}

export type HabitExpectationSatisfactionInput = {
  platformSummary: HabitPlatformSummary | null | undefined
  habitName: string
  archetypeConfig?: unknown
  referenceDate: string
}

function isExpectationEvaluationMet(
  evaluation: NonNullable<HabitPlatformSummary['habitHealth']>['expectationEvaluation']
): boolean {
  if (!evaluation) {
    return false
  }

  if (evaluation.state === 'satisfied') {
    return true
  }

  return (
    evaluation.targetCount > 0 &&
    isExpectationWindowSatisfied(evaluation.progressCount, evaluation.targetCount)
  )
}

function isExpectationMetFromSummarySignals(
  summary: HabitPlatformSummary,
  expectation?: HabitExpectation
): boolean {
  if (!expectation) {
    return false
  }

  if (expectation.frequency !== 'weekly' && expectation.frequency !== 'workdays') {
    return false
  }

  // Only use consistency fallback when health evaluation is unavailable.
  if (summary.habitHealth?.expectationEvaluation) {
    return false
  }

  const progressCount = summary.habitConsistency?.activeDaysThisWeek ?? 0
  return isExpectationWindowSatisfied(progressCount, expectation.targetCount)
}

/**
 * Whether a habit's configured expectation is satisfied for health / goal semantics.
 * This is **not** Habit Day completion — use {@link hasHabitDayRequirementsComplete}
 * for Dashboard / Focus Habit Day presentation (C7 Stage 3B).
 */
export function isHabitExpectationSatisfied(
  summary: HabitPlatformSummary,
  referenceDate: string,
  context: ExpectationSatisfactionContext = {}
): boolean {
  const canonical = resolveCanonicalWindowSatisfaction(summary.habitConsistency ?? {})
  if (canonical !== undefined) {
    return canonical
  }

  const evaluation = summary.habitHealth?.expectationEvaluation

  if (evaluation && isExpectationEvaluationMet(evaluation)) {
    return true
  }

  if (isExpectationMetFromSummarySignals(summary, context.expectation)) {
    return true
  }

  return hasDashboardLoggedToday(summary, referenceDate)
}

/**
 * Canonical satisfaction check for goal members and health presentation.
 * For Dashboard Habit Day Completed Today presentation, use {@link hasHabitDayRequirementsComplete}.
 */
export function resolveHabitExpectationSatisfiedForMember(
  input: HabitExpectationSatisfactionInput
): boolean {
  if (!input.platformSummary) {
    return false
  }

  const expectation = resolveHabitExpectation(input.archetypeConfig, input.habitName)
  return isHabitExpectationSatisfied(input.platformSummary, input.referenceDate, { expectation })
}

/**
 * Habit Day completion badge (C7 Stage 3A).
 * Gate: Habit Day Requirement Evaluation. Labels: presentation only.
 * Weekly period fulfillment alone does not produce a Habit Day badge.
 */
export function resolveExpectationCompletionBadge(
  summary: HabitPlatformSummary,
  referenceDate: string,
  context: ExpectationSatisfactionContext = {}
): string | null {
  const expectation =
    context.expectation ?? resolveHabitExpectation(undefined, summary.habitName)

  if (!hasHabitDayRequirementsComplete(summary, referenceDate, { expectation })) {
    return null
  }

  if (hasDashboardLoggedToday(summary, referenceDate)) {
    if (summary.archetypeId === 'custom') {
      return PRESENTATION_TERMINOLOGY.completedToday
    }
    return PRESENTATION_TERMINOLOGY.loggedToday
  }

  if (summary.archetypeId === 'custom') {
    return PRESENTATION_TERMINOLOGY.completedToday
  }

  return PRESENTATION_TERMINOLOGY.loggedToday
}
