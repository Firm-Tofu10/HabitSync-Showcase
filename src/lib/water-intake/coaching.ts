import { getCalendarWeekRange } from '@/lib/consistency'

import { resolveWaterConsistency, resolveWaterGoalStreak } from './consistency-signals'
import {
  buildDailyWaterTotals,
  computeGoalCompletionPercent,
  computeWeeklyGoalHitRate,
  getDailyTotal,
  listRecentDates,
} from './daily-aggregates'
import type {
  BuildWaterAnalyticsInput,
  WaterCoachingInsight,
  WaterCoachingProfile,
  WaterCoachingState,
} from './types'

const STATE_LABELS: Record<WaterCoachingState, string> = {
  ON_TRACK: 'On Track',
  BELOW_TARGET: 'Below Target',
  INCONSISTENT: 'Inconsistent',
  EXCELLENT: 'Excellent',
}

function resolveCoachingState(input: {
  activeDaysThisWeek: number
  todayCompletionPercent: number
  weeklyHitRate: number
  currentStreak: number
  chronicUnderTarget: boolean
}): WaterCoachingState {
  if (
    input.todayCompletionPercent >= 100 &&
    input.currentStreak >= 3 &&
    input.weeklyHitRate >= 70
  ) {
    return 'EXCELLENT'
  }

  const inconsistentPattern =
    input.chronicUnderTarget || (input.activeDaysThisWeek >= 4 && input.weeklyHitRate < 50)

  if (inconsistentPattern) {
    return 'INCONSISTENT'
  }

  if (input.todayCompletionPercent < 80) {
    return 'BELOW_TARGET'
  }

  return 'ON_TRACK'
}

function buildStateSummary(
  state: WaterCoachingState,
  todayIntakeOz: number,
  dailyGoalOz: number,
  currentStreak: number
): string {
  switch (state) {
    case 'EXCELLENT':
      return `Excellent hydration — ${todayIntakeOz} oz today with a ${currentStreak}-day streak.`
    case 'ON_TRACK':
      return `On track at ${todayIntakeOz} oz of ${dailyGoalOz} oz today.`
    case 'BELOW_TARGET':
      return `Below today's target — ${todayIntakeOz} oz logged of ${dailyGoalOz} oz goal.`
    case 'INCONSISTENT':
      return `Consistency needs attention — recent days vary widely around your ${dailyGoalOz} oz goal.`
    default:
      return `Today's intake: ${todayIntakeOz} oz.`
  }
}

function detectChronicUnderTarget(
  dailyTotals: Record<string, number>,
  goalOz: number,
  referenceDate: string
): boolean {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  const dates = listRecentDates(referenceDate, 7).filter(
    (date) => date >= weekStart && date <= weekEnd
  )
  const loggedDates = dates.filter((date) => getDailyTotal(dailyTotals, date) > 0)
  if (loggedDates.length < 4) {
    return false
  }

  const underDays = loggedDates.filter(
    (date) => getDailyTotal(dailyTotals, date) < goalOz * 0.8
  ).length
  return underDays >= Math.ceil(loggedDates.length * 0.75)
}

function buildWaterCoachingInsights(input: {
  dailyTotals: Record<string, number>
  goalOz: number
  referenceDate: string
  todayCompletionPercent: number
  weeklyHitRate: number
  currentStreak: number
  chronicUnderTarget: boolean
  trainingIntent?: BuildWaterAnalyticsInput['trainingIntent']
}): WaterCoachingInsight[] {
  const insights: WaterCoachingInsight[] = []
  const yesterday = listRecentDates(input.referenceDate, 2)[1]
  const yesterdayTotal = getDailyTotal(input.dailyTotals, yesterday)

  if (yesterdayTotal < input.goalOz) {
    insights.push({
      id: 'missed-goal-yesterday',
      type: 'missed_goal',
      title: 'Missed yesterday\'s goal',
      message: `You logged ${yesterdayTotal} oz yesterday — aim for ${input.goalOz} oz today.`,
      priority: 'high',
    })
  }

  if (input.weeklyHitRate >= 60 && input.weeklyHitRate < 85) {
    insights.push({
      id: 'improving-consistency',
      type: 'improving_consistency',
      title: 'Consistency improving',
      message: `${input.weeklyHitRate}% of days this week met your goal — keep building the habit.`,
      priority: 'medium',
    })
  }

  if (input.currentStreak >= 2) {
    insights.push({
      id: 'streak-growth',
      type: 'streak_growth',
      title: 'Streak growing',
      message: `${input.currentStreak}-day goal streak — ${input.trainingIntent === 'IMPROVE' ? 'your consistency focus is paying off' : 'maintain momentum with steady logging'}.`,
      priority: 'low',
    })
  }

  if (input.chronicUnderTarget) {
    insights.push({
      id: 'chronic-under-target',
      type: 'chronic_under_target',
      title: 'Chronic under-target intake',
      message: `Most of the past week landed below 80% of your ${input.goalOz} oz goal. Try smaller, frequent logs (+8 oz).`,
      priority: 'high',
    })
  }

  if (input.todayCompletionPercent < 50 && insights.length === 0) {
    insights.push({
      id: 'below-target-today',
      type: 'missed_goal',
      title: 'Behind pace today',
      message: `At ${input.todayCompletionPercent}% of goal — add a ${input.goalOz >= 16 ? '16 oz' : '8 oz'} entry to catch up.`,
      priority: 'high',
    })
  }

  return insights
}

export function buildWaterCoachingProfile(
  input: BuildWaterAnalyticsInput
): WaterCoachingProfile {
  const dailyTotals = buildDailyWaterTotals(input.entries)
  const todayIntakeOz = getDailyTotal(dailyTotals, input.referenceDate)
  const goalCompletionPercent = computeGoalCompletionPercent(
    todayIntakeOz,
    input.dailyGoalOz
  )

  const consistency = resolveWaterConsistency(input)
  const currentStreak = resolveWaterGoalStreak(consistency)
  const loggingStreak = consistency.currentStreak

  const weeklyHitRate = computeWeeklyGoalHitRate(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )
  const chronicUnderTarget = detectChronicUnderTarget(
    dailyTotals,
    input.dailyGoalOz,
    input.referenceDate
  )

  const state = resolveCoachingState({
    activeDaysThisWeek: consistency.activeDaysThisWeek,
    todayCompletionPercent: goalCompletionPercent,
    weeklyHitRate,
    currentStreak,
    chronicUnderTarget,
  })

  const insights = buildWaterCoachingInsights({
    dailyTotals,
    goalOz: input.dailyGoalOz,
    referenceDate: input.referenceDate,
    todayCompletionPercent: goalCompletionPercent,
    weeklyHitRate,
    currentStreak,
    chronicUnderTarget,
    trainingIntent: input.trainingIntent,
  })

  return {
    state,
    stateLabel: STATE_LABELS[state],
    summary: buildStateSummary(state, todayIntakeOz, input.dailyGoalOz, currentStreak),
    insights,
    todayIntakeOz,
    dailyGoalOz: input.dailyGoalOz,
    goalCompletionPercent,
    currentStreak,
    loggingStreak,
  }
}
