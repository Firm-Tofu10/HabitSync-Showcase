import { evaluateAimTrainingConsistency } from '@/lib/consistency/adapters/aim'
import type { ConsistencyResult } from '@/lib/consistency'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import { filterPerformanceLogs } from '@/lib/analytics/consistency-only-logs'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'

import { rhythmInputsFromConsistency } from './consistency-contract'
import { buildBehavioralSignals } from '../signals'
import { evaluateHabitHealth } from '../evaluate'
import type { HealthEvaluationContext, HabitHealthResult } from '../types'
import type { ExpectationHealthInput } from '../expectation-health'

export { AIM_TRAINING_DAYS_PER_WEEK } from '@/lib/consistency/adapters/aim'

export type AimHealthAdapterInput = {
  habitId: string
  logs: LogDisplayRecord[]
  habitCreatedAt: string
  referenceDate: string
  previousHealthScore?: number | null
  /** Platform orchestration — consume precomputed Consistency contract when provided. */
  habitConsistency?: ConsistencyResult
  expectationHealth?: ExpectationHealthInput
}

export function evaluateAimTrainingHealth(input: AimHealthAdapterInput): HabitHealthResult {
  const consistency =
    input.habitConsistency ??
    evaluateAimTrainingConsistency({
      habitId: input.habitId,
      logs: input.logs,
      referenceDate: input.referenceDate,
    })

  const performanceLogs = filterPerformanceLogs(input.logs)
  const performedDateKeys = extractTrainingDates(performanceLogs)

  const context: HealthEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'aim_training',
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: { daysPerWeek: 5 },
    previousHealthScore: input.previousHealthScore,
    expectationHealth: input.expectationHealth,
  }

  const signals = buildBehavioralSignals({
    performedDateKeys,
    completionEvents: performedDateKeys.map((performedDateKey) => ({
      performedDateKey,
      eventType: 'session',
    })),
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: context.intendedFrequency,
    consistency: rhythmInputsFromConsistency(consistency),
  })

  return evaluateHabitHealth(context, signals)
}
