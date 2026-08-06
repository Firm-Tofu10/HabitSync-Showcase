import { filterPerformanceLogs } from '@/lib/analytics/consistency-only-logs'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'

import { evaluateConsistency } from '../evaluate'
import type { ConsistencyEvaluationContext, ConsistencyResult } from '../types'
import { resolveExpectationWindowSpec } from './expectation-window'

/** Aim training target rhythm — 5 active days per week. */
export const AIM_TRAINING_DAYS_PER_WEEK = 5

export type AimConsistencyAdapterInput = {
  habitId: string
  logs: LogDisplayRecord[]
  referenceDate: string
  requireToday?: boolean
  /** Configured expectation — opts into the canonical (window-based) Streak. */
  expectation?: HabitExpectation
  /** System-generated vacation days (Contract C9) — see `HabitConsistencySignals`. */
  vacationDateKeys?: string[]
}

export function evaluateAimTrainingConsistency(
  input: AimConsistencyAdapterInput
): ConsistencyResult {
  const performanceLogs = filterPerformanceLogs(input.logs)
  const performedDateKeys = extractTrainingDates(performanceLogs)

  const context: ConsistencyEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'aim_training',
    referenceDate: input.referenceDate,
    intendedFrequency: { daysPerWeek: AIM_TRAINING_DAYS_PER_WEEK },
    requireToday: input.requireToday,
    expectationWindow: input.expectation
      ? resolveExpectationWindowSpec(input.expectation, 'aim_training')
      : undefined,
  }

  return evaluateConsistency(context, {
    performedDateKeys,
    activeDateKeys: performedDateKeys,
    vacationDateKeys: input.vacationDateKeys,
  })
}
