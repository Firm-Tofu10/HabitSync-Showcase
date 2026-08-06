import {
  computeConsistencyScore,
  computeLessonCompletionRate,
  computeStudyDayStreak,
  countProjectsCompleted,
  sumWeeklyStudyMinutes,
  listRecentDates,
} from './study-aggregates'
import type { BuildLearningAnalyticsInput, LearningEvaluationSummary } from './types'

function computeFollowThroughScore(
  sessions: BuildLearningAnalyticsInput['sessions'],
  referenceDate: string
): number {
  const dates = listRecentDates(referenceDate, 14)
  let opportunities = 0
  let followThroughs = 0

  for (let index = 1; index < dates.length; index += 1) {
    const priorDate = dates[index]
    const currentDate = dates[index - 1]
    const priorMinutes = sessions
      .filter((s) => s.date === priorDate)
      .reduce((sum, s) => sum + s.durationMinutes, 0)
    const currentMinutes = sessions
      .filter((s) => s.date === currentDate)
      .reduce((sum, s) => sum + s.durationMinutes, 0)

    if (priorMinutes < 20) {
      opportunities += 1
      if (currentMinutes >= 20) {
        followThroughs += 1
      }
    }
  }

  if (opportunities === 0) {
    return 100
  }
  return Math.round((followThroughs / opportunities) * 100)
}

export function evaluateLearningHabit(
  input: BuildLearningAnalyticsInput
): LearningEvaluationSummary {
  const weeklyStudyMinutes = sumWeeklyStudyMinutes(input.sessions, input.referenceDate)
  const consistencyScore = computeConsistencyScore(input.sessions, input.referenceDate)
  const completionRate = computeLessonCompletionRate(input.sessions)
  const followThroughScore = computeFollowThroughScore(input.sessions, input.referenceDate)
  const projectsCompleted = countProjectsCompleted(input.sessions, input.referenceDate)
  const streak = computeStudyDayStreak(input.sessions, input.referenceDate)

  const goalProgress = Math.min(
    100,
    Math.round((weeklyStudyMinutes / input.weeklyStudyGoalMinutes) * 100)
  )

  const effectivenessScore = Math.round(
    goalProgress * 0.3 +
      consistencyScore * 0.3 +
      completionRate * 0.15 +
      followThroughScore * 0.15 +
      Math.min(streak * 10, 100) * 0.1
  )

  return {
    weeklyStudyMinutes,
    consistencyScore,
    completionRate,
    followThroughScore,
    projectsCompleted,
    effectivenessScore,
    formula:
      '30% weekly goal + 30% consistency + 15% lesson completion + 15% follow-through + 10% streak',
  }
}
