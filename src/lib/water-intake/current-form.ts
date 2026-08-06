import { getCalendarWeekRange } from '@/lib/consistency'

import { resolveWaterConsistency, resolveWaterGoalStreak } from './consistency-signals'
import {
  buildDailyWaterTotals,
  computeAverageDailyIntake,
  computeWeeklyGoalHitRate,
  getDailyTotal,
  listRecentDates,
} from './daily-aggregates'
import type { BuildWaterAnalyticsInput, WaterCurrentForm, WaterFormStatus } from './types'

function computeTrendDirection(
  dailyTotals: Record<string, number>,
  referenceDate: string
): 'up' | 'flat' | 'down' {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  const weekDates = listRecentDates(referenceDate, 7).filter(
    (date) => date >= weekStart && date <= weekEnd
  )
  if (weekDates.length < 2) {
    return 'flat'
  }

  const midpoint = Math.ceil(weekDates.length / 2)
  const firstHalfDates = new Set(weekDates.slice(midpoint))
  const secondHalfDates = new Set(weekDates.slice(0, midpoint))
  const firstHalf = weekDates
    .filter((date) => firstHalfDates.has(date))
    .reduce((sum, date) => sum + getDailyTotal(dailyTotals, date), 0)
  const secondHalf = weekDates
    .filter((date) => secondHalfDates.has(date))
    .reduce((sum, date) => sum + getDailyTotal(dailyTotals, date), 0)

  if (secondHalf > firstHalf * 1.1) {
    return 'up'
  }
  if (secondHalf < firstHalf * 0.9) {
    return 'down'
  }
  return 'flat'
}

function resolveFormStatus(input: {
  weeklyHitRate: number
  todayCompletionPercent: number
  trendDirection: 'up' | 'flat' | 'down'
  recoveringToday: boolean
}): WaterFormStatus {
  if (input.weeklyHitRate >= 95 && input.todayCompletionPercent >= 90) {
    return 'Near Peak'
  }

  if (input.recoveringToday && input.trendDirection !== 'down') {
    return 'Recovering'
  }

  if (input.trendDirection === 'down' && input.todayCompletionPercent < 80) {
    return 'Declining'
  }

  return 'On Track'
}

function buildFormDescription(status: WaterFormStatus, weeklyHitRate: number): string {
  switch (status) {
    case 'Near Peak':
      return `${weeklyHitRate}% weekly goal adherence with strong execution today.`
    case 'On Track':
      return `Steady progress — ${weeklyHitRate}% of recent days met your goal.`
    case 'Recovering':
      return 'Bouncing back after a low day — today\'s logging is improving.'
    case 'Declining':
      return 'Recent intake is trending down — prioritize smaller, frequent logs.'
    default:
      return ''
  }
}

export function buildWaterCurrentForm(input: BuildWaterAnalyticsInput): WaterCurrentForm {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  const todayIntakeOz = getDailyTotal(dailyTotals, input.referenceDate)
  const todayCompletionPercent = Math.round((todayIntakeOz / input.dailyGoalOz) * 100)
  const weeklyHitRate = computeWeeklyGoalHitRate(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )
  // Goal-hit streak from the Consistency Engine's `goal_met` variant —
  // equivalent to the former local `computeDailyStreak` (Initiative 2D).
  const currentStreak = resolveWaterGoalStreak(resolveWaterConsistency(input))
  const trendDirection = computeTrendDirection(dailyTotals, input.referenceDate)

  const yesterday = listRecentDates(input.referenceDate, 2)[1]
  const recoveringToday =
    getDailyTotal(dailyTotals, yesterday) < input.dailyGoalOz &&
    todayIntakeOz >= input.dailyGoalOz * 0.5

  const status = resolveFormStatus({
    weeklyHitRate,
    todayCompletionPercent,
    trendDirection,
    recoveringToday,
  })

  return {
    status,
    description: buildFormDescription(status, weeklyHitRate),
    weeklyGoalHitRate: weeklyHitRate,
    streakDays: currentStreak,
    trendDirection,
  }
}

export function buildWaterIntakeSnapshot(input: BuildWaterAnalyticsInput): {
  averageDailyOz: number
  weeklyHitRate: number
} {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  return {
    averageDailyOz: computeAverageDailyIntake(dailyTotals, input.referenceDate),
    weeklyHitRate: computeWeeklyGoalHitRate(
      dailyTotals,
      input.dailyGoalOz,
      input.referenceDate
    ),
  }
}
