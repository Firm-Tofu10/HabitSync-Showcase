import { evaluateLearningConsistency } from '@/lib/consistency/adapters/learning'
import type { ConsistencyResult } from '@/lib/consistency'
import { getActiveStudyDates } from '@/lib/learning/study-aggregates'
import type { StudySessionEntry } from '@/lib/learning/types'

import { rhythmInputsFromConsistency } from './consistency-contract'
import { buildBehavioralSignals } from '../signals'
import { evaluateHabitHealth } from '../evaluate'
import type { CompletionEvent, HealthEvaluationContext, HabitHealthResult } from '../types'
import type { ExpectationHealthInput } from '../expectation-health'

export { LEARNING_DAYS_PER_WEEK } from '@/lib/consistency/adapters/learning'

export type LearningHealthAdapterInput = {
  habitId: string
  sessions: StudySessionEntry[]
  habitCreatedAt: string
  referenceDate: string
  previousHealthScore?: number | null
  /** Platform orchestration — consume precomputed Consistency contract when provided. */
  habitConsistency?: ConsistencyResult
  expectationHealth?: ExpectationHealthInput
}

export function evaluateLearningHealth(input: LearningHealthAdapterInput): HabitHealthResult {
  const consistency =
    input.habitConsistency ??
    evaluateLearningConsistency({
      habitId: input.habitId,
      sessions: input.sessions,
      referenceDate: input.referenceDate,
    })

  const performedDateKeys = getActiveStudyDates(input.sessions)
  const completionEvents: CompletionEvent[] = performedDateKeys.map((performedDateKey) => ({
    performedDateKey,
    eventType: 'session',
  }))

  const context: HealthEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'learning',
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: { daysPerWeek: 5 },
    previousHealthScore: input.previousHealthScore,
    expectationHealth: input.expectationHealth,
  }

  const signals = buildBehavioralSignals({
    performedDateKeys,
    completionEvents,
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: context.intendedFrequency,
    consistency: rhythmInputsFromConsistency(consistency),
  })

  return evaluateHabitHealth(context, signals)
}
