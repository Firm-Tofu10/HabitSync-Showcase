import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { getActiveStudyDates } from '@/lib/learning/study-aggregates'
import type { StudySessionEntry } from '@/lib/learning/types'

import { evaluateConsistency } from '../evaluate'
import type { ConsistencyEvaluationContext, ConsistencyResult } from '../types'
import { resolveExpectationWindowSpec } from './expectation-window'

export const LEARNING_DAYS_PER_WEEK = 5

export type LearningConsistencyAdapterInput = {
  habitId: string
  sessions: StudySessionEntry[]
  referenceDate: string
  requireToday?: boolean
  /** Configured expectation — opts into the canonical (window-based) Streak. */
  expectation?: HabitExpectation
  /** System-generated vacation days (Contract C9) — see `HabitConsistencySignals`. */
  vacationDateKeys?: string[]
}

export function evaluateLearningConsistency(
  input: LearningConsistencyAdapterInput
): ConsistencyResult {
  const activeDateKeys = getActiveStudyDates(input.sessions)

  const context: ConsistencyEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'learning',
    referenceDate: input.referenceDate,
    intendedFrequency: { daysPerWeek: LEARNING_DAYS_PER_WEEK },
    requireToday: input.requireToday,
    expectationWindow: input.expectation
      ? resolveExpectationWindowSpec(input.expectation, 'learning')
      : undefined,
  }

  return evaluateConsistency(context, {
    performedDateKeys: activeDateKeys,
    activeDateKeys,
    vacationDateKeys: input.vacationDateKeys,
  })
}
