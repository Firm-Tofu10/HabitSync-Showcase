import {
  buildDailyWaterTotals,
  computeAverageDailyIntake,
  computeWeeklyGoalHitRate,
  getDailyTotal,
  listRecentDates,
} from '@/lib/water-intake/daily-aggregates'
import type { WaterIntakeEntry } from '@/lib/water-intake/types'

import { assemblePerformanceResult } from '../evaluate'
import { buildHabitScopeRecord } from '../records'
import type { FormStatus, PerformanceResult } from '../types'

export type WaterPerformanceAdapterInput = {
  habitId: string
  entries: WaterIntakeEntry[]
  dailyGoalOz: number
  referenceDate: string
}

const DAILY_GOAL_METRIC_ID = 'daily-goal-completion'
const WEEKLY_AVERAGE_METRIC_ID = 'weekly-average-intake'

function computeVolumeTrendDirection(
  dailyTotals: Record<string, number>,
  referenceDate: string
): 'up' | 'flat' | 'down' {
  const weekDates = listRecentDates(referenceDate, 7)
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

function mapWaterTrend(
  trend: 'up' | 'flat' | 'down'
): import('@/lib/analytics/types').TrendDirection {
  if (trend === 'up') {
    return 'improving'
  }
  if (trend === 'down') {
    return 'declining'
  }
  return 'stable'
}

function resolveWaterDominantStatus(input: {
  weeklyHitRate: number
  todayCompletionPercent: number
  trendDirection: 'up' | 'flat' | 'down'
  recoveringToday: boolean
}): FormStatus {
  if (input.weeklyHitRate >= 95 && input.todayCompletionPercent >= 90) {
    return 'NEAR_PEAK'
  }

  if (input.recoveringToday && input.trendDirection !== 'down') {
    return 'RECOVERING'
  }

  if (input.trendDirection === 'down' && input.todayCompletionPercent < 80) {
    return 'BELOW_BASELINE'
  }

  return 'STABLE'
}

function computeDailyCompletionHistory(
  dailyTotals: Record<string, number>,
  dailyGoalOz: number,
  referenceDate: string,
  dayCount: number
): number[] {
  const dates = listRecentDates(referenceDate, dayCount)
  return dates.map((date) => {
    const total = getDailyTotal(dailyTotals, date)
    return Math.round((total / dailyGoalOz) * 100)
  })
}

export function evaluateWaterIntakePerformance(
  input: WaterPerformanceAdapterInput
): PerformanceResult {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  const todayIntakeOz = getDailyTotal(dailyTotals, input.referenceDate)
  const todayCompletionPercent = Math.round(
    (todayIntakeOz / input.dailyGoalOz) * 100
  )
  const weeklyHitRate = computeWeeklyGoalHitRate(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )
  const averageDailyOz = computeAverageDailyIntake(
    dailyTotals,
    input.referenceDate
  )
  const trendDirection = computeVolumeTrendDirection(
    dailyTotals,
    input.referenceDate
  )

  const yesterday = listRecentDates(input.referenceDate, 2)[1]
  const recoveringToday =
    getDailyTotal(dailyTotals, yesterday) < input.dailyGoalOz &&
    todayIntakeOz >= input.dailyGoalOz * 0.5

  const completionHistory = computeDailyCompletionHistory(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate,
    30
  )
  const careerBestCompletion = completionHistory.length
    ? Math.max(...completionHistory)
    : null
  const recentBestCompletion =
    completionHistory.length > 0
      ? Math.max(...completionHistory.slice(0, 7))
      : null

  const dailyGoalRecord = buildHabitScopeRecord({
    scopeId: input.habitId,
    scopeName: 'Hydration',
    metricId: DAILY_GOAL_METRIC_ID,
    metricName: 'Daily Goal Completion',
    unit: '%',
    direction: 'higher_better',
    careerBest: careerBestCompletion,
    recentBest: recentBestCompletion,
    currentForm: todayCompletionPercent,
    trendDirection: mapWaterTrend(trendDirection),
    lastUpdated: input.referenceDate,
  })

  const weeklyAveragePercent = Math.round(
    (averageDailyOz / input.dailyGoalOz) * 100
  )
  const weeklyRecord = buildHabitScopeRecord({
    scopeId: input.habitId,
    scopeName: 'Hydration',
    metricId: WEEKLY_AVERAGE_METRIC_ID,
    metricName: 'Weekly Average Intake',
    unit: '%',
    direction: 'higher_better',
    careerBest: careerBestCompletion,
    recentBest: recentBestCompletion,
    currentForm: weeklyAveragePercent,
    trendDirection: mapWaterTrend(trendDirection),
    lastUpdated: input.referenceDate,
  })

  const dominantFormStatus = resolveWaterDominantStatus({
    weeklyHitRate,
    todayCompletionPercent,
    trendDirection,
    recoveringToday,
  })

  const result = assemblePerformanceResult({
    context: {
      habitId: input.habitId,
      archetypeId: 'water_intake',
      referenceDate: input.referenceDate,
    },
    habitRecords: [dailyGoalRecord, weeklyRecord],
    sampleCount: input.entries.length,
  })

  return {
    ...result,
    dominantFormStatus,
  }
}
