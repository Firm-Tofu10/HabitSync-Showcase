import {
  computeLessonCompletionRate,
  computeWeeklyTrendDirection,
  daysSinceLastStudy,
  getDailyStudyMinutes,
  buildDailyStudyMinutes,
  sumWeeklyStudyMinutes,
} from '@/lib/learning/study-aggregates'
import type { StudySessionEntry } from '@/lib/learning/types'

import { assemblePerformanceResult } from '../evaluate'
import { buildHabitScopeRecord } from '../records'
import type { FormStatus, PerformanceResult } from '../types'

export type LearningPerformanceAdapterInput = {
  habitId: string
  sessions: StudySessionEntry[]
  weeklyStudyGoalMinutes: number
  referenceDate: string
}

const STUDY_MINUTES_METRIC_ID = 'weekly-study-minutes'
const LESSON_COMPLETION_METRIC_ID = 'lesson-completion-rate'

function mapWeeklyTrendToFormTrend(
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

function resolveLearningDominantStatus(input: {
  weeklyMinutes: number
  weeklyGoal: number
  trendDirection: 'up' | 'flat' | 'down'
  daysSinceLast: number | null
  todayMinutes: number
  totalSessions: number
}): FormStatus {
  if (
    input.weeklyMinutes >= input.weeklyGoal * 1.15 &&
    input.trendDirection === 'up'
  ) {
    return 'NEAR_PEAK'
  }

  if (
    (input.daysSinceLast !== null && input.daysSinceLast >= 4) ||
    (input.trendDirection === 'down' && input.weeklyMinutes < input.weeklyGoal * 0.5)
  ) {
    return 'BELOW_BASELINE'
  }

  if (input.totalSessions <= 10 && input.weeklyMinutes < input.weeklyGoal * 0.6) {
    return 'RECOVERING'
  }

  if (input.weeklyMinutes >= input.weeklyGoal || input.todayMinutes >= 20) {
    return 'STABLE'
  }

  return 'RECOVERING'
}

function computeWeeklyStudyHistory(
  sessions: StudySessionEntry[],
  referenceDate: string,
  lookbackWeeks: number
): number[] {
  const totals: number[] = []
  for (let weekOffset = 0; weekOffset < lookbackWeeks; weekOffset += 1) {
    const date = new Date(`${referenceDate}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - weekOffset * 7)
    const weekDate = date.toISOString().slice(0, 10)
    totals.push(sumWeeklyStudyMinutes(sessions, weekDate))
  }
  return totals
}

export function evaluateLearningPerformance(
  input: LearningPerformanceAdapterInput
): PerformanceResult {
  const weeklyStudyMinutes = sumWeeklyStudyMinutes(
    input.sessions,
    input.referenceDate
  )
  const lessonCompletionRate = computeLessonCompletionRate(input.sessions)
  const trendDirection = computeWeeklyTrendDirection(
    input.sessions,
    input.referenceDate
  )
  const daysSinceLast = daysSinceLastStudy(input.sessions, input.referenceDate)
  const todayMinutes = getDailyStudyMinutes(
    buildDailyStudyMinutes(input.sessions),
    input.referenceDate
  )
  const weeklyHistory = computeWeeklyStudyHistory(
    input.sessions,
    input.referenceDate,
    8
  )
  const careerBestWeekly = weeklyHistory.length
    ? Math.max(...weeklyHistory)
    : null
  const recentBestWeekly =
    weeklyHistory.length > 1 ? Math.max(...weeklyHistory.slice(0, 4)) : careerBestWeekly

  const studyMinutesRecord = buildHabitScopeRecord({
    scopeId: input.habitId,
    scopeName: 'Study',
    metricId: STUDY_MINUTES_METRIC_ID,
    metricName: 'Weekly Study Minutes',
    unit: 'min',
    direction: 'higher_better',
    careerBest: careerBestWeekly,
    recentBest: recentBestWeekly,
    currentForm: weeklyStudyMinutes,
    trendDirection: mapWeeklyTrendToFormTrend(trendDirection),
    lastUpdated: input.referenceDate,
  })

  const lessonRecord = buildHabitScopeRecord({
    scopeId: input.habitId,
    scopeName: 'Study',
    metricId: LESSON_COMPLETION_METRIC_ID,
    metricName: 'Lesson Completion',
    unit: '%',
    direction: 'higher_better',
    careerBest: lessonCompletionRate,
    recentBest: lessonCompletionRate,
    currentForm: lessonCompletionRate,
    trendDirection: 'stable',
    lastUpdated: input.referenceDate,
  })

  const dominantFormStatus = resolveLearningDominantStatus({
    weeklyMinutes: weeklyStudyMinutes,
    weeklyGoal: input.weeklyStudyGoalMinutes,
    trendDirection,
    daysSinceLast,
    todayMinutes,
    totalSessions: input.sessions.length,
  })

  const result = assemblePerformanceResult({
    context: {
      habitId: input.habitId,
      archetypeId: 'learning',
      referenceDate: input.referenceDate,
    },
    habitRecords: [studyMinutesRecord, lessonRecord],
    sampleCount: input.sessions.length,
  })

  return {
    ...result,
    dominantFormStatus,
  }
}
