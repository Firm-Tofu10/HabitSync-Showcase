import {
  computeConsistencyScore,
  computeStudyDayStreak,
  countStudyDays,
  daysSinceLastStudy,
  getDailyStudyMinutes,
  buildDailyStudyMinutes,
  sumWeeklyStudyMinutes,
} from './study-aggregates'
import { getCalendarWeekRange } from '@/lib/consistency'
import type {
  BuildLearningAnalyticsInput,
  LearningCoachingInsight,
  LearningCoachingState,
  LearningDailyCoachingSummary,
} from './types'

const STATE_LABELS: Record<LearningCoachingState, string> = {
  BUILDING_MOMENTUM: 'Building Momentum',
  CONSISTENT: 'Consistent',
  STALLED: 'Stalled',
  INTENSIVE_PROGRESS: 'Intensive Progress',
  RECOVERY: 'Recovery',
}

function resolveCoachingState(input: {
  sessions: BuildLearningAnalyticsInput['sessions']
  referenceDate: string
  weeklyMinutes: number
  weeklyGoal: number
  consistencyScore: number
  studyDayStreak: number
  daysSinceLast: number | null
  todayMinutes: number
}): LearningCoachingState {
  const totalSessions = input.sessions.length
  const studyDays = countStudyDays(input.sessions, input.referenceDate)

  if (
    input.daysSinceLast !== null &&
    input.daysSinceLast >= 3 &&
    input.todayMinutes >= 15
  ) {
    return 'RECOVERY'
  }

  if (
    input.weeklyMinutes >= input.weeklyGoal * 1.2 &&
    input.consistencyScore >= 70 &&
    input.studyDayStreak >= 3
  ) {
    return 'INTENSIVE_PROGRESS'
  }

  if (
    (input.daysSinceLast !== null && input.daysSinceLast >= 4) ||
    (studyDays <= 1 && totalSessions > 3)
  ) {
    return 'STALLED'
  }

  if (totalSessions <= 8 && studyDays >= 2 && input.consistencyScore < 60) {
    return 'BUILDING_MOMENTUM'
  }

  if (input.consistencyScore >= 55) {
    return 'CONSISTENT'
  }

  return 'BUILDING_MOMENTUM'
}

function buildInsights(input: {
  state: LearningCoachingState
  weeklyMinutes: number
  weeklyGoal: number
  consistencyScore: number
  studyDayStreak: number
  todayMinutes: number
  lessonsThisWeek: number
  projectsThisWeek: number
  trainingIntent?: BuildLearningAnalyticsInput['trainingIntent']
}): LearningCoachingInsight[] {
  const insights: LearningCoachingInsight[] = []

  if (input.todayMinutes >= 30) {
    insights.push({
      id: 'win-today-study',
      type: 'win',
      title: 'Solid study block today',
      message: `${input.todayMinutes} minutes logged — keep the session momentum going.`,
      priority: 'medium',
    })
  }

  if (input.studyDayStreak >= 3) {
    insights.push({
      id: 'win-streak',
      type: 'win',
      title: 'Study streak growing',
      message: `${input.studyDayStreak}-day study streak — consistency compounds skill.`,
      priority: 'low',
    })
  }

  if (input.lessonsThisWeek >= 3) {
    insights.push({
      id: 'win-lessons',
      type: 'win',
      title: 'Lessons stacking up',
      message: `${input.lessonsThisWeek} lessons completed this week.`,
      priority: 'medium',
    })
  }

  if (input.weeklyMinutes < input.weeklyGoal * 0.5) {
    insights.push({
      id: 'concern-low-volume',
      type: 'concern',
      title: 'Below weekly study target',
      message: `${input.weeklyMinutes} of ${input.weeklyGoal} goal minutes — schedule a focused block.`,
      priority: 'high',
    })
  }

  if (input.consistencyScore < 40 && input.state !== 'BUILDING_MOMENTUM') {
    insights.push({
      id: 'concern-consistency',
      type: 'concern',
      title: 'Inconsistent study rhythm',
      message: 'Study days are sparse this week — shorter daily sessions beat long gaps.',
      priority: 'high',
    })
  }

  if (input.state === 'STALLED') {
    insights.push({
      id: 'concern-stalled',
      type: 'concern',
      title: 'Study momentum stalled',
      message: 'Recent gap detected — a 30-minute session today restarts the habit.',
      priority: 'high',
    })
  }

  const focusByIntent: Record<string, string> = {
    MAINTAIN: 'Protect your rhythm with one steady 45-minute review block.',
    IMPROVE: 'Target your weakest topic with a lesson + quiz session.',
    INTENSIVE: 'Stack two study blocks today — lesson morning, project afternoon.',
  }

  insights.push({
    id: 'suggested-focus',
    type: 'suggested_focus',
    title: 'Suggested focus',
    message:
      focusByIntent[input.trainingIntent ?? 'MAINTAIN'] ??
      'Log your next study session with topic and difficulty.',
    priority: 'medium',
  })

  return insights
}

export function buildLearningCoachingProfile(
  input: BuildLearningAnalyticsInput
): LearningDailyCoachingSummary {
  const daily = buildDailyStudyMinutes(input.sessions)
  const todayMinutes = getDailyStudyMinutes(daily, input.referenceDate)
  const weeklyMinutes = sumWeeklyStudyMinutes(input.sessions, input.referenceDate)
  const consistencyScore = computeConsistencyScore(input.sessions, input.referenceDate)
  const studyDayStreak = computeStudyDayStreak(input.sessions, input.referenceDate)
  const daysSinceLast = daysSinceLastStudy(input.sessions, input.referenceDate)

  const { weekStart, weekEnd } = getCalendarWeekRange(input.referenceDate)
  const lessonsThisWeek = input.sessions.filter(
    (s) => s.date >= weekStart && s.date <= weekEnd && s.lessonCompleted
  ).length
  const projectsThisWeek = input.sessions.filter(
    (s) => s.date >= weekStart && s.date <= weekEnd && s.projectWork
  ).length

  const state = resolveCoachingState({
    sessions: input.sessions,
    referenceDate: input.referenceDate,
    weeklyMinutes,
    weeklyGoal: input.weeklyStudyGoalMinutes,
    consistencyScore,
    studyDayStreak,
    daysSinceLast,
    todayMinutes,
  })

  const wins: string[] = []
  const concerns: string[] = []

  if (todayMinutes >= 15) {
    wins.push(`${todayMinutes} minutes studied today`)
  }
  if (studyDayStreak >= 2) {
    wins.push(`${studyDayStreak}-day study streak`)
  }
  if (lessonsThisWeek > 0) {
    wins.push(`${lessonsThisWeek} lesson(s) completed this week`)
  }
  if (weeklyMinutes >= input.weeklyStudyGoalMinutes) {
    wins.push('Weekly study goal met')
  }

  if (weeklyMinutes < input.weeklyStudyGoalMinutes * 0.6) {
    concerns.push('Weekly study volume below target')
  }
  if (state === 'STALLED') {
    concerns.push('Study frequency has dropped')
  }
  if (consistencyScore < 50) {
    concerns.push('Irregular study days this week')
  }

  const insights = buildInsights({
    state,
    weeklyMinutes,
    weeklyGoal: input.weeklyStudyGoalMinutes,
    consistencyScore,
    studyDayStreak,
    todayMinutes,
    lessonsThisWeek,
    projectsThisWeek,
    trainingIntent: input.trainingIntent,
  })

  const suggestedFocus =
    insights.find((i) => i.type === 'suggested_focus')?.message ??
    'Log your next study session with topic and duration.'

  const primarySummary = (() => {
    switch (state) {
      case 'INTENSIVE_PROGRESS':
        return `Intensive progress — ${weeklyMinutes} min this week with strong consistency.`
      case 'CONSISTENT':
        return `Consistent study rhythm — ${consistencyScore}% of days active this week.`
      case 'STALLED':
        return `Momentum stalled — last meaningful gap detected. A short session today helps.`
      case 'RECOVERY':
        return `Recovering well — you're back after a break with ${todayMinutes} min today.`
      case 'BUILDING_MOMENTUM':
      default:
        return `Building momentum — ${input.sessions.length} sessions logged. Keep stacking study days.`
    }
  })()

  return {
    primarySummary,
    state,
    stateLabel: STATE_LABELS[state],
    wins,
    concerns,
    suggestedFocus,
    insights,
  }
}
