import { evaluateWaterIntakeConsistency } from '@/lib/consistency/adapters/water'
import type { ConsistencyResult } from '@/lib/consistency'
import { buildDailyWaterTotals } from '@/lib/water-intake/daily-aggregates'
import type { WaterIntakeEntry } from '@/lib/water-intake/types'

import { rhythmInputsFromConsistency } from './consistency-contract'
import { buildBehavioralSignals } from '../signals'
import { evaluateHabitHealth } from '../evaluate'
import type { CompletionEvent, HealthEvaluationContext, HabitHealthResult } from '../types'
import type { ExpectationHealthInput } from '../expectation-health'

export { WATER_DAYS_PER_WEEK } from '@/lib/consistency/adapters/water'

export type WaterHealthAdapterInput = {
  habitId: string
  entries: WaterIntakeEntry[]
  dailyGoalOz: number
  habitCreatedAt: string
  referenceDate: string
  previousHealthScore?: number | null
  /** Platform orchestration — consume precomputed Consistency contract when provided. */
  habitConsistency?: ConsistencyResult
  expectationHealth?: ExpectationHealthInput
}

export function evaluateWaterIntakeHealth(input: WaterHealthAdapterInput): HabitHealthResult {
  const consistency =
    input.habitConsistency ??
    evaluateWaterIntakeConsistency({
      habitId: input.habitId,
      entries: input.entries,
      dailyGoalOz: input.dailyGoalOz,
      referenceDate: input.referenceDate,
    })

  const dailyTotals = buildDailyWaterTotals(input.entries)
  const loggedDates = Object.keys(dailyTotals)
    .filter((date) => dailyTotals[date] > 0)
    .sort((a, b) => a.localeCompare(b))

  const completionEvents: CompletionEvent[] = loggedDates.map((performedDateKey) => ({
    performedDateKey,
    eventType:
      dailyTotals[performedDateKey] >= input.dailyGoalOz ? 'goal_met' : 'partial',
  }))

  const context: HealthEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'water_intake',
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: { daysPerWeek: 7 },
    previousHealthScore: input.previousHealthScore,
    expectationHealth: input.expectationHealth,
  }

  const signals = buildBehavioralSignals({
    performedDateKeys: loggedDates,
    completionEvents,
    referenceDate: input.referenceDate,
    habitCreatedAt: input.habitCreatedAt,
    intendedFrequency: context.intendedFrequency,
    consistency: rhythmInputsFromConsistency(consistency),
  })

  return evaluateHabitHealth(context, signals)
}
