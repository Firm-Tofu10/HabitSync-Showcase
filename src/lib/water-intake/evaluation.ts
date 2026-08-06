import { getCalendarWeekRange } from '@/lib/consistency'

import { resolveWaterConsistency, resolveWaterGoalStreak } from './consistency-signals'
import {
  buildDailyWaterTotals,
  computeGoalCompletionPercent,
  computeWeeklyGoalHitRate,
  getDailyTotal,
  listRecentDates,
} from './daily-aggregates'
import type { BuildWaterAnalyticsInput, WaterEvaluationSummary } from './types'

/**
 * Detect follow-through when user logs after a below-target coaching day.
 * Simplified lifestyle analogue of recommendation follow-through.
 * Water-specific heuristic — not owned by the Consistency Engine.
 */
function computeRecommendationFollowThroughRate(
  dailyTotals: Record<string, number>,
  goalOz: number,
  referenceDate: string
): number {
  const dates = listRecentDates(referenceDate, 14)
  let opportunities = 0
  let followThroughs = 0

  for (let index = 1; index < dates.length; index += 1) {
    const priorDate = dates[index]
    const currentDate = dates[index - 1]
    const priorTotal = getDailyTotal(dailyTotals, priorDate)
    const currentTotal = getDailyTotal(dailyTotals, currentDate)

    if (priorTotal < goalOz * 0.8) {
      opportunities += 1
      if (currentTotal >= goalOz * 0.8) {
        followThroughs += 1
      }
    }
  }

  if (opportunities === 0) {
    return 100
  }

  return Math.round((followThroughs / opportunities) * 100)
}

export function evaluateWaterIntakeHabit(
  input: BuildWaterAnalyticsInput
): WaterEvaluationSummary {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  const { weekStart, weekEnd } = getCalendarWeekRange(input.referenceDate)
  const dates = listRecentDates(input.referenceDate, 7).filter(
    (date) => date >= weekStart && date <= weekEnd
  )

  const completionRates = dates.map((date) =>
    computeGoalCompletionPercent(getDailyTotal(dailyTotals, date), input.dailyGoalOz)
  )
  const goalCompletionRate =
    completionRates.length === 0
      ? 0
      : Math.round(completionRates.reduce((sum, value) => sum + value, 0) / completionRates.length)

  // Water-specific goal-hit rate — no Consistency Engine equivalent.
  const weeklyConsistency = computeWeeklyGoalHitRate(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )

  // Goal-hit streak from the Consistency Engine's `goal_met` variant —
  // equivalent to the former local `computeDailyStreak` (Initiative 2D).
  const streakMaintenanceDays = resolveWaterGoalStreak(resolveWaterConsistency(input))

  const recommendationFollowThroughRate = computeRecommendationFollowThroughRate(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )

  const effectivenessScore = Math.round(
    goalCompletionRate * 0.35 +
      weeklyConsistency * 0.35 +
      Math.min(streakMaintenanceDays * 10, 100) * 0.15 +
      recommendationFollowThroughRate * 0.15
  )

  return {
    goalCompletionRate,
    weeklyConsistency,
    streakMaintenanceDays,
    recommendationFollowThroughRate,
    effectivenessScore,
    formula:
      '35% goal completion + 35% weekly consistency + 15% streak (capped) + 15% follow-through',
  }
}
