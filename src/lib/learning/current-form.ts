import {
  computeConsistencyScore,
  computeLessonCompletionRate,
  computeStudyDayStreak,
  computeWeeklyTrendDirection,
  countStudyDays,
  daysSinceLastStudy,
  sumWeeklyStudyMinutes,
  getDailyStudyMinutes,
  buildDailyStudyMinutes,
} from './study-aggregates'
import type { BuildLearningAnalyticsInput, LearningCurrentForm, LearningFormStatus } from './types'

function resolveFormStatus(input: {
  trendDirection: 'up' | 'flat' | 'down'
  daysSinceLast: number | null
  todayMinutes: number
  weeklyMinutes: number
  weeklyGoal: number
  totalSessions: number
}): LearningFormStatus {
  if (
    input.weeklyMinutes >= input.weeklyGoal * 1.15 &&
    input.trendDirection === 'up'
  ) {
    return 'ACCELERATING'
  }

  if (
    (input.daysSinceLast !== null && input.daysSinceLast >= 4) ||
    (input.trendDirection === 'down' && input.weeklyMinutes < input.weeklyGoal * 0.5)
  ) {
    return 'STALLED'
  }

  if (input.totalSessions <= 10 && input.weeklyMinutes < input.weeklyGoal * 0.6) {
    return 'BUILDING'
  }

  if (input.weeklyMinutes >= input.weeklyGoal || input.todayMinutes >= 20) {
    return 'ON_TRACK'
  }

  return 'BUILDING'
}

function buildDescription(
  status: LearningFormStatus,
  weeklyMinutes: number,
  weeklyGoal: number
): string {
  switch (status) {
    case 'ACCELERATING':
      return `Study volume is climbing — ${weeklyMinutes} min this week (goal ${weeklyGoal} min).`
    case 'ON_TRACK':
      return `Steady learning rhythm with ${weeklyMinutes} min logged this week.`
    case 'BUILDING':
      return 'Early habit formation — short, frequent sessions build lasting momentum.'
    case 'STALLED':
      return 'Study frequency dropped — restart with a focused 30–45 minute block.'
    default:
      return ''
  }
}

export function buildLearningCurrentForm(input: BuildLearningAnalyticsInput): LearningCurrentForm {
  const weeklyStudyMinutes = sumWeeklyStudyMinutes(input.sessions, input.referenceDate)
  const studyDayStreak = computeStudyDayStreak(input.sessions, input.referenceDate)
  const lessonCompletionRate = computeLessonCompletionRate(input.sessions)
  const trendDirection = computeWeeklyTrendDirection(input.sessions, input.referenceDate)
  const daysSinceLast = daysSinceLastStudy(input.sessions, input.referenceDate)
  const todayMinutes = getDailyStudyMinutes(
    buildDailyStudyMinutes(input.sessions),
    input.referenceDate
  )

  const status = resolveFormStatus({
    trendDirection,
    daysSinceLast,
    todayMinutes,
    weeklyMinutes: weeklyStudyMinutes,
    weeklyGoal: input.weeklyStudyGoalMinutes,
    totalSessions: input.sessions.length,
  })

  return {
    status,
    description: buildDescription(
      status,
      weeklyStudyMinutes,
      input.weeklyStudyGoalMinutes
    ),
    weeklyStudyMinutes,
    studyDayStreak,
    lessonCompletionRate,
    trendDirection,
  }
}

export function buildLearningSnapshot(input: BuildLearningAnalyticsInput): {
  todayStudyMinutes: number
  weeklyStudyMinutes: number
  studyDaysThisWeek: number
  consistencyScore: number
} {
  const dailyTotals = buildDailyStudyMinutes(input.sessions)
  return {
    todayStudyMinutes: getDailyStudyMinutes(dailyTotals, input.referenceDate),
    weeklyStudyMinutes: sumWeeklyStudyMinutes(input.sessions, input.referenceDate),
    studyDaysThisWeek: countStudyDays(input.sessions, input.referenceDate),
    consistencyScore: computeConsistencyScore(input.sessions, input.referenceDate),
  }
}
