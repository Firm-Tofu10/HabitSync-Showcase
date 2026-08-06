import type { TrainingIntent } from '@/lib/training-intent/types'

export type StudyTopicCategoryId =
  | 'programming'
  | 'cybersecurity'
  | 'databases'
  | 'algorithms'
  | 'web_development'
  | 'projects'
  | string

export type StudySessionEntry = {
  logId: string
  /** Performed calendar day (YYYY-MM-DD) — use for all date-based analytics. */
  date: string
  /** When the study session happened (ISO). */
  performedAt: string
  /** When the log row was created (ISO); audit/history only. */
  loggedAt: string | null
  durationMinutes: number
  topic: string
  topicCategory?: StudyTopicCategoryId
  lessonCompleted: boolean
  projectWork: boolean
  difficulty?: number
  notes?: string
  quizScore?: number
  retentionScore?: number
  progressUnit?: string
  progressAmount?: number
}

export type LearningCoachingState =
  | 'BUILDING_MOMENTUM'
  | 'CONSISTENT'
  | 'STALLED'
  | 'INTENSIVE_PROGRESS'
  | 'RECOVERY'

export type LearningCoachingInsightType =
  | 'win'
  | 'concern'
  | 'suggested_focus'

export type LearningCoachingInsight = {
  id: string
  type: LearningCoachingInsightType
  title: string
  message: string
  priority: 'high' | 'medium' | 'low'
}

export type LearningDailyCoachingSummary = {
  primarySummary: string
  state: LearningCoachingState
  stateLabel: string
  wins: string[]
  concerns: string[]
  suggestedFocus: string
  insights: LearningCoachingInsight[]
}

export type LearningFormStatus = 'ON_TRACK' | 'BUILDING' | 'STALLED' | 'ACCELERATING'

export type LearningCurrentForm = {
  status: LearningFormStatus
  description: string
  weeklyStudyMinutes: number
  studyDayStreak: number
  lessonCompletionRate: number
  trendDirection: 'up' | 'flat' | 'down'
}

export type LearningEvaluationSummary = {
  weeklyStudyMinutes: number
  consistencyScore: number
  completionRate: number
  followThroughScore: number
  projectsCompleted: number
  effectivenessScore: number
  formula: string
}

export type BuildLearningAnalyticsInput = {
  sessions: StudySessionEntry[]
  weeklyStudyGoalMinutes: number
  referenceDate: string
  trainingIntent?: TrainingIntent
}
