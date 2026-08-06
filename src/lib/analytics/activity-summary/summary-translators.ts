import type { ConsistencyStreakResult } from '@/lib/consistency'
import type { ConsistencyProfile } from '@/lib/human-performance/consistency-analytics'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import { getActiveStudyDates } from '@/lib/learning/study-aggregates'
import type { LearningEvaluationSummary, StudySessionEntry } from '@/lib/learning/types'
import { computeExpectationProgressPresentation } from '@/lib/habits/habit-expectation-progress'
import type { WaterCoachingProfile } from '@/lib/water-intake/types'
import { startOfMonth, startOfWeek } from '@/lib/human-performance/training-dates'

import {
  formatCompactStreakLabel,
  resolveCanonicalOrActiveStreak,
} from './canonical-streak'
import {
  computeLongestConsecutiveDayStreak,
  computeLongestStreakFromLogs,
} from './streak-utils'
import type { ActivitySummaryMetric, HabitActivitySummary } from './types'

function metric(
  label: string,
  value: string,
  group: ActivitySummaryMetric['group'],
  sublabel?: string
): ActivitySummaryMetric {
  return sublabel ? { label, value, sublabel, group } : { label, value, group }
}

/**
 * Aim Training — training days from ConsistencyProfile; Current streak is
 * Active Streak (ADR-002 today-inactive contract).
 */
export function translateAimTrainingActivitySummary(input: {
  consistencyProfile: ConsistencyProfile
  logs: LogDisplayRecord[]
  /** Canonical window streak when the engine evaluated an expectation. */
  consistencyStreak?: ConsistencyStreakResult
}): HabitActivitySummary {
  const { consistencyProfile: profile } = input
  const longestStreak = computeLongestStreakFromLogs(input.logs)
  const currentStreak = resolveCanonicalOrActiveStreak({
    consistencyStreak: input.consistencyStreak,
    activeStreak: profile.currentStreak,
  })
  const currentStreakLabel = formatCompactStreakLabel({
    consistencyStreak: input.consistencyStreak,
    activeStreak: profile.currentStreak,
  })

  const metrics: ActivitySummaryMetric[] = [
    metric('This week', String(profile.trainingDaysThisWeek), 'activity', 'training days'),
    metric(
      'This month',
      String(profile.trainingDaysThisMonth),
      'activity',
      'calendar month training days'
    ),
    metric('Current streak', currentStreakLabel, 'consistency'),
    metric(
      'Longest streak',
      `${longestStreak} day${longestStreak === 1 ? '' : 's'}`,
      'consistency'
    ),
  ]

  return {
    archetypeId: 'aim_training',
    title: 'Activity & Consistency',
    subtitle: PRESENTATION_TERMINOLOGY.consistencyAttendanceHint,
    metrics,
    weekCount: profile.trainingDaysThisWeek,
    monthCount: profile.trainingDaysThisMonth,
    currentStreak,
    longestStreak,
    status: profile.lastTrainingDate ? 'active' : 'no_recent_activity',
    trend: undefined,
  }
}

/**
 * Water Intake — today progress and hydration logging (Active) streak.
 */
export function translateWaterIntakeActivitySummary(input: {
  coaching: WaterCoachingProfile
  dailyGoalOz: number
  consistencyStreak?: ConsistencyStreakResult
}): HabitActivitySummary {
  const activeStreak = input.coaching.loggingStreak
  const currentStreak = resolveCanonicalOrActiveStreak({
    consistencyStreak: input.consistencyStreak,
    activeStreak,
  })
  const currentStreakLabel = formatCompactStreakLabel({
    consistencyStreak: input.consistencyStreak,
    activeStreak,
  })

  const metrics: ActivitySummaryMetric[] = [
    metric(
      'Today',
      `${input.coaching.todayIntakeOz} oz`,
      'activity',
      `Goal ${input.dailyGoalOz} oz`
    ),
    metric(
      'Goal progress',
      `${input.coaching.goalCompletionPercent}%`,
      'activity',
      `${input.coaching.todayIntakeOz} / ${input.dailyGoalOz} oz`
    ),
    metric('Current streak', currentStreakLabel, 'consistency'),
  ]

  return {
    archetypeId: 'water_intake',
    title: 'Hydration',
    metrics,
    weekCount: null,
    monthCount: null,
    currentStreak,
    // TODO(6E): longest hydration streak — requires historical goal-hit streak scan in water-intake layer.
    longestStreak: null,
    status: input.coaching.state,
    trend: undefined,
  }
}

/**
 * Learning — weekly study volume and study-day Active Streak.
 */
export function translateLearningActivitySummary(input: {
  evaluation: LearningEvaluationSummary
  studyDayStreak: number
  sessions: StudySessionEntry[]
  referenceDate: string
  weeklyStudyGoalMinutes: number
  consistencyStreak?: ConsistencyStreakResult
}): HabitActivitySummary {
  const lessonDates = [...new Set(
    input.sessions
      .filter((session) => session.lessonCompleted)
      .map((session) => session.date)
  )].sort((a, b) => a.localeCompare(b))

  const weekStart = startOfWeek(input.referenceDate)
  const monthStart = startOfMonth(input.referenceDate)
  const lessonsToday = input.sessions.filter(
    (session) => session.lessonCompleted && session.date === input.referenceDate
  ).length
  const lessonsThisWeek = input.sessions.filter(
    (session) =>
      session.lessonCompleted &&
      session.date >= weekStart &&
      session.date <= input.referenceDate
  ).length
  const lessonsThisMonth = input.sessions.filter(
    (session) =>
      session.lessonCompleted &&
      session.date >= monthStart &&
      session.date <= input.referenceDate
  ).length
  const lastCompletionDate = lessonDates.at(-1) ?? null
  // Longest streak uses the SAME active-study-day definition as the current
  // streak and consistency calendar (not lesson-completion dates) so all three
  // agree.
  const longestStreak = computeLongestConsecutiveDayStreak(getActiveStudyDates(input.sessions))
  const weeklyProgress = computeExpectationProgressPresentation({
    actualMinutes: input.evaluation.weeklyStudyMinutes,
    weeklyTargetMinutes: input.weeklyStudyGoalMinutes,
  })
  const currentStreak = resolveCanonicalOrActiveStreak({
    consistencyStreak: input.consistencyStreak,
    activeStreak: input.studyDayStreak,
  })
  const currentStreakLabel = formatCompactStreakLabel({
    consistencyStreak: input.consistencyStreak,
    activeStreak: input.studyDayStreak,
  })

  const metrics: ActivitySummaryMetric[] = [
    metric(
      'Goal progress',
      weeklyProgress.percentLabel,
      'activity',
      weeklyProgress.ratioLabel
    ),
    metric('Lessons today', String(lessonsToday), 'activity'),
    metric(
      'This week',
      `${lessonsThisWeek}`,
      'activity',
      'lessons completed'
    ),
    metric(
      'This month',
      `${lessonsThisMonth}`,
      'activity',
      'calendar month lessons'
    ),
    metric('Current streak', currentStreakLabel, 'consistency'),
    metric(
      'Longest streak',
      `${longestStreak} day${longestStreak === 1 ? '' : 's'}`,
      'consistency'
    ),
    metric(
      'Last completion',
      lastCompletionDate ?? 'No completions yet',
      'consistency'
    ),
  ]

  return {
    archetypeId: 'learning',
    title: 'Learning Activity',
    metrics,
    weekCount: lessonsThisWeek,
    monthCount: lessonsThisMonth,
    currentStreak,
    longestStreak,
    status: input.evaluation.consistencyScore >= 70 ? 'consistent' : 'building',
    trend: undefined,
  }
}
