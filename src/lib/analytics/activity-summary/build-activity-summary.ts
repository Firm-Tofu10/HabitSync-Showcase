import type { ConsistencyStreakResult } from '@/lib/consistency'
import type { ConsistencyProfile } from '@/lib/human-performance/consistency-analytics'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { LearningEvaluationSummary, StudySessionEntry } from '@/lib/learning/types'
import type { WaterCoachingProfile } from '@/lib/water-intake/types'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'

import {
  translateAimTrainingActivitySummary,
  translateLearningActivitySummary,
  translateWaterIntakeActivitySummary,
} from './summary-translators'
import type { HabitActivitySummary } from './types'

export type BuildAimActivitySummaryInput = {
  archetypeId: 'aim_training'
  consistencyProfile: ConsistencyProfile
  logs: LogDisplayRecord[]
  /** Canonical window streak when available — preferred over Active Streak. */
  consistencyStreak?: ConsistencyStreakResult
}

export type BuildWaterActivitySummaryInput = {
  archetypeId: 'water_intake'
  coaching: WaterCoachingProfile
  dailyGoalOz: number
  consistencyStreak?: ConsistencyStreakResult
}

export type BuildLearningActivitySummaryInput = {
  archetypeId: 'learning'
  evaluation: LearningEvaluationSummary
  studyDayStreak: number
  sessions: StudySessionEntry[]
  referenceDate: string
  weeklyStudyGoalMinutes: number
  consistencyStreak?: ConsistencyStreakResult
}

export type BuildActivitySummaryInput =
  | BuildAimActivitySummaryInput
  | BuildWaterActivitySummaryInput
  | BuildLearningActivitySummaryInput

export function buildActivitySummary(
  input: BuildActivitySummaryInput
): HabitActivitySummary {
  switch (input.archetypeId) {
    case 'aim_training':
      return translateAimTrainingActivitySummary({
        consistencyProfile: input.consistencyProfile,
        logs: input.logs,
        consistencyStreak: input.consistencyStreak,
      })
    case 'water_intake':
      return translateWaterIntakeActivitySummary({
        coaching: input.coaching,
        dailyGoalOz: input.dailyGoalOz,
        consistencyStreak: input.consistencyStreak,
      })
    case 'learning':
      return translateLearningActivitySummary({
        evaluation: input.evaluation,
        studyDayStreak: input.studyDayStreak,
        sessions: input.sessions,
        referenceDate: input.referenceDate,
        weeklyStudyGoalMinutes: input.weeklyStudyGoalMinutes,
        consistencyStreak: input.consistencyStreak,
      })
    default: {
      const _exhaustive: never = input
      return _exhaustive
    }
  }
}

export function buildUnsupportedArchetypeSummary(
  archetypeId: ActivityArchetypeId
): HabitActivitySummary {
  return {
    archetypeId,
    title: 'Activity',
    metrics: [],
    weekCount: null,
    monthCount: null,
    currentStreak: null,
    longestStreak: null,
  }
}
