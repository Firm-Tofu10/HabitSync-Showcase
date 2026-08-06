import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'

import { resolveHabitDayRequirementInventory } from './inventory'
import {
  HABIT_DAY_REQUIREMENT_EVALUATION_VERSION,
  type HabitDayAggregateStatus,
  type HabitDayCompletionReasonKey,
  type HabitDayRequirement,
  type HabitDayRequirementEvaluation,
  type HabitDayRequirementEvidence,
  type HabitDayRequirementResult,
} from './types'

export type EvaluateHabitDayRequirementsInput = {
  habitId: string
  archetypeId: string
  /** Time System Habit Day key — never invented here. */
  referenceDate: string
  /** Singular expectation bridge until multi-requirement config lands. */
  expectation: HabitExpectation
  evidence: HabitDayRequirementEvidence
}

/**
 * Evaluate one Habit Day–scoped success requirement from platform evidence.
 *
 * Priority (evidence ≠ success — Consistency C3):
 * 1. Outcome Logging No → impossible (cannot succeed this Habit Day)
 * 2. Outcome Logging Yes → satisfied
 * 3. Daily Consistency Streak `currentWindowSatisfied` when present
 * 4. Activity date match — bridge for habits without a daily streak signal
 */
function evaluateHabitDaySuccessRequirement(
  requirement: HabitDayRequirement,
  referenceDate: string,
  evidence: HabitDayRequirementEvidence
): HabitDayRequirementResult {
  const outcome = evidence.checkoffDayOutcome ?? null

  if (outcome === 'no') {
    return {
      requirement,
      status: 'impossible',
      progress: { progressCount: 0, targetCount: requirement.targetCount },
      evidence: {
        source: 'checkoff_outcome',
        notes: { checkoffDayOutcome: 'no' },
      },
    }
  }

  if (outcome === 'yes') {
    return {
      requirement,
      status: 'satisfied',
      progress: { progressCount: 1, targetCount: requirement.targetCount },
      evidence: {
        source: 'checkoff_outcome',
        notes: { checkoffDayOutcome: 'yes' },
      },
    }
  }

  // Daily Consistency Streak is Habit Day–authoritative (evidence ≠ success).
  // Workdays/weekly streaks are period windows — do not gate Habit Day success.
  const streak = evidence.consistencyStreak
  if (streak && streak.frequency === 'daily') {
    const progressCount = streak.currentWindowProgressCount ?? (streak.currentWindowSatisfied ? 1 : 0)
    const targetCount = streak.targetCount ?? requirement.targetCount
    return {
      requirement,
      status: streak.currentWindowSatisfied ? 'satisfied' : 'unsatisfied',
      progress: { progressCount, targetCount },
      evidence: {
        source: 'consistency_streak',
        notes: {
          frequency: streak.frequency,
          currentWindowSatisfied: streak.currentWindowSatisfied,
        },
      },
    }
  }

  if (evidence.lastActiveDate === referenceDate) {
    return {
      requirement,
      status: 'satisfied',
      progress: { progressCount: 1, targetCount: requirement.targetCount },
      evidence: {
        source: 'activity_date',
        notes: { lastActiveDate: evidence.lastActiveDate ?? null },
      },
    }
  }

  return {
    requirement,
    status: 'unsatisfied',
    progress: { progressCount: 0, targetCount: requirement.targetCount },
    evidence: {
      source: 'none',
      notes: {
        lastActiveDate: evidence.lastActiveDate ?? null,
        hasDailyConsistencyStreak: Boolean(streak && streak.frequency === 'daily'),
      },
    },
  }
}

function evaluateRequirement(
  requirement: HabitDayRequirement,
  referenceDate: string,
  evidence: HabitDayRequirementEvidence
): HabitDayRequirementResult {
  switch (requirement.kind) {
    case 'habit_day_success':
    case 'habit_day_volume':
    case 'habit_day_outcome':
      return evaluateHabitDaySuccessRequirement(requirement, referenceDate, evidence)
    default: {
      const _exhaustive: never = requirement.kind
      return _exhaustive
    }
  }
}

function resolveAggregate(results: HabitDayRequirementResult[]): {
  habitDayComplete: boolean
  aggregateStatus: HabitDayAggregateStatus
  completionReasonKey: HabitDayCompletionReasonKey
  satisfied: HabitDayRequirementResult[]
  unsatisfied: HabitDayRequirementResult[]
  impossible: HabitDayRequirementResult[]
} {
  if (results.length === 0) {
    return {
      habitDayComplete: false,
      aggregateStatus: 'not_applicable',
      completionReasonKey: 'no_habit_day_requirements',
      satisfied: [],
      unsatisfied: [],
      impossible: [],
    }
  }

  const satisfied = results.filter((r) => r.status === 'satisfied')
  const unsatisfied = results.filter((r) => r.status === 'unsatisfied')
  const impossible = results.filter((r) => r.status === 'impossible')

  if (unsatisfied.length === 0 && impossible.length === 0) {
    return {
      habitDayComplete: true,
      aggregateStatus: 'complete',
      completionReasonKey: 'all_habit_day_requirements_satisfied',
      satisfied,
      unsatisfied,
      impossible,
    }
  }

  return {
    habitDayComplete: false,
    aggregateStatus: 'incomplete',
    completionReasonKey:
      impossible.length > 0 && unsatisfied.length === 0
        ? 'impossible_requirements_remain'
        : 'unsatisfied_requirements_remain',
    satisfied,
    unsatisfied,
    impossible,
  }
}

/**
 * Authoritative Habit Day Requirement Evaluation producer.
 *
 * Evaluates only Habit Day–scoped requirements. Weekly/workdays period
 * satisfaction does not set `habitDayComplete`.
 */
export function evaluateHabitDayRequirements(
  input: EvaluateHabitDayRequirementsInput
): HabitDayRequirementEvaluation {
  const requirements = resolveHabitDayRequirementInventory(input.expectation)
  const results = requirements.map((requirement) =>
    evaluateRequirement(requirement, input.referenceDate, input.evidence)
  )
  const aggregate = resolveAggregate(results)

  return {
    habitId: input.habitId,
    archetypeId: input.archetypeId,
    referenceDate: input.referenceDate,
    engineVersion: HABIT_DAY_REQUIREMENT_EVALUATION_VERSION,
    requirements,
    results,
    ...aggregate,
  }
}

export type HabitDayRequirementEvaluationContext = {
  expectation?: HabitExpectation
}

/**
 * Convenience entry from platform summary evidence.
 * Presentation consumers should migrate to this (or `evaluateHabitDayRequirements`)
 * in later C7 stages — not in Stage 2.
 */
export function evaluateHabitDayRequirementsFromSummary(
  summary: HabitPlatformSummary,
  referenceDate: string,
  context: HabitDayRequirementEvaluationContext = {}
): HabitDayRequirementEvaluation {
  const expectation =
    context.expectation ?? resolveHabitExpectation(undefined, summary.habitName)

  return evaluateHabitDayRequirements({
    habitId: summary.habitId,
    archetypeId: summary.archetypeId,
    referenceDate,
    expectation,
    evidence: {
      lastActiveDate: summary.habitConsistency?.lastActiveDate ?? null,
      consistencyStreak: summary.habitConsistency?.consistencyStreak ?? null,
      checkoffDayOutcome: summary.checkoffDayOutcome ?? null,
    },
  })
}
