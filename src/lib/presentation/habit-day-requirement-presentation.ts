/**
 * Presentation edge for Habit Day Requirement Evaluation (C7 Stage 3A).
 *
 * Consumes the authoritative producer — does not re-derive completion from
 * evidence or period heuristics. Badge/copy remain caller responsibilities.
 *
 * Spec: docs/architecture/habit-day-requirement-evaluation.md
 * ADR-029
 */

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import {
  evaluateHabitDayRequirementsFromSummary,
  type HabitDayRequirementEvaluation,
} from '@/lib/requirement-evaluation'

export type HabitDayRequirementPresentationContext = {
  expectation?: HabitExpectation
  /** When set, used instead of habitName defaults for expectation resolution. */
  archetypeConfig?: unknown
}

function resolveExpectation(
  summary: HabitPlatformSummary,
  context: HabitDayRequirementPresentationContext
): HabitExpectation {
  if (context.expectation) {
    return context.expectation
  }
  return resolveHabitExpectation(context.archetypeConfig, summary.habitName)
}

/** Full Habit Day RE result for presentation consumers. */
export function resolveHabitDayRequirementEvaluation(
  summary: HabitPlatformSummary,
  referenceDate: string,
  context: HabitDayRequirementPresentationContext = {}
): HabitDayRequirementEvaluation {
  return evaluateHabitDayRequirementsFromSummary(summary, referenceDate, {
    expectation: resolveExpectation(summary, context),
  })
}

/**
 * Whether Habit Day–scoped requirements are complete (Completed Today product sense).
 * Authoritative for Stage 3A presentation wrappers — not Focus routing.
 */
export function hasHabitDayRequirementsComplete(
  summary: HabitPlatformSummary,
  referenceDate: string,
  context: HabitDayRequirementPresentationContext = {}
): boolean {
  return resolveHabitDayRequirementEvaluation(summary, referenceDate, context).habitDayComplete
}
