/**
 * Shared Consistency Engine consumption for Water analytics consumers
 * (coaching, current-form, evaluation). Consistency Contract § Engine
 * Ownership — streak numbers are read from the engine, never re-derived.
 */
import { evaluateWaterIntakeConsistency } from '@/lib/consistency'
import type { ConsistencyResult } from '@/lib/consistency'

import type { BuildWaterAnalyticsInput } from './types'

/**
 * Prefers a caller-supplied ConsistencyResult (e.g. platform composition)
 * to avoid a redundant evaluation pass; otherwise evaluates the Water
 * adapter so consumers never fall back to an independent streak calculation.
 */
export function resolveWaterConsistency(input: BuildWaterAnalyticsInput): ConsistencyResult {
  if (input.consistency) {
    return input.consistency
  }
  return evaluateWaterIntakeConsistency({
    habitId: 'water_intake',
    entries: input.entries,
    dailyGoalOz: input.dailyGoalOz,
    referenceDate: input.referenceDate,
  })
}

/**
 * Goal-hit streak — the engine's `goal_met` streak variant (day-based,
 * ADR-002 fallback-tolerant). Equivalent to the former `computeDailyStreak`
 * helper. Distinct from Active Streak (`consistency.currentStreak`) and from
 * the window-based `consistencyStreak`.
 */
export function resolveWaterGoalStreak(consistency: ConsistencyResult): number {
  return (
    consistency.streakVariants?.find((variant) => variant.id === 'goal_met')?.currentStreak ?? 0
  )
}
