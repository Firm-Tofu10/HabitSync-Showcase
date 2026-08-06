import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { isExpectationWindowSatisfied } from '@/lib/habits/habit-expectation-progress'
import { buildDailyWaterTotals } from '@/lib/water-intake/daily-aggregates'
import type { WaterIntakeEntry } from '@/lib/water-intake/types'

import { evaluateConsistency } from '../evaluate'
import type { ConsistencyEvaluationContext, ConsistencyResult } from '../types'
import { resolveExpectationWindowSpec } from './expectation-window'

export const WATER_DAYS_PER_WEEK = 7

export type WaterConsistencyAdapterInput = {
  habitId: string
  entries: WaterIntakeEntry[]
  dailyGoalOz: number
  referenceDate: string
  requireToday?: boolean
  /** Configured expectation — opts into the canonical (window-based) Streak. */
  expectation?: HabitExpectation
  /** System-generated vacation days (Contract C9) — see `HabitConsistencySignals`. */
  vacationDateKeys?: string[]
}

export function evaluateWaterIntakeConsistency(
  input: WaterConsistencyAdapterInput
): ConsistencyResult {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  const loggedDates = Object.keys(dailyTotals)
    .filter((date) => dailyTotals[date] > 0)
    .sort((a, b) => a.localeCompare(b))

  const goalMetDates = loggedDates.filter((date) =>
    isExpectationWindowSatisfied(dailyTotals[date], input.dailyGoalOz)
  )

  const context: ConsistencyEvaluationContext = {
    habitId: input.habitId,
    archetypeId: 'water_intake',
    referenceDate: input.referenceDate,
    intendedFrequency: { daysPerWeek: WATER_DAYS_PER_WEEK },
    requireToday: input.requireToday,
    expectationWindow: input.expectation
      ? resolveExpectationWindowSpec(input.expectation, 'water_intake')
      : undefined,
  }

  return evaluateConsistency(context, {
    performedDateKeys: loggedDates,
    activeDateKeys: loggedDates,
    // Canonical Streak evidence is success-based (goal met), distinct from
    // Active Streak's activity-based evidence (Contract C3) — see
    // `HabitConsistencySignals.expectationEvidenceDateKeys`.
    expectationEvidenceDateKeys: goalMetDates,
    vacationDateKeys: input.vacationDateKeys,
    streakVariants: [
      {
        id: 'logging',
        labelKey: 'consistency.variant.logging_streak',
        activeDateKeys: loggedDates,
      },
      {
        id: 'goal_met',
        labelKey: 'consistency.variant.goal_streak',
        activeDateKeys: goalMetDates,
      },
    ],
  })
}
