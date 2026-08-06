import type { ConsistencyResult } from '@/lib/consistency'
import type { TrainingIntent } from '@/lib/training-intent/types'

export type WaterIntakeEntry = {
  logId: string
  /** Performed calendar day (YYYY-MM-DD) — use for all date-based analytics. */
  date: string
  /** When the intake happened (ISO). */
  performedAt: string
  /** When the log row was created (ISO); audit/history only. */
  loggedAt: string | null
  amountOz: number
}

export type WaterCoachingState =
  | 'ON_TRACK'
  | 'BELOW_TARGET'
  | 'INCONSISTENT'
  | 'EXCELLENT'

export type WaterCoachingInsightType =
  | 'missed_goal'
  | 'improving_consistency'
  | 'streak_growth'
  | 'chronic_under_target'

export type WaterCoachingInsight = {
  id: string
  type: WaterCoachingInsightType
  title: string
  message: string
  priority: 'high' | 'medium' | 'low'
}

export type WaterCoachingProfile = {
  state: WaterCoachingState
  stateLabel: string
  summary: string
  insights: WaterCoachingInsight[]
  todayIntakeOz: number
  dailyGoalOz: number
  goalCompletionPercent: number
  /** Goal-completion streak — the coaching-facing streak (consecutive goal-hit days). */
  currentStreak: number
  /** Logging streak — consecutive days with any intake; matches the consistency calendar. */
  loggingStreak: number
}

export type WaterFormStatus =
  | 'Near Peak'
  | 'On Track'
  | 'Recovering'
  | 'Declining'

export type WaterCurrentForm = {
  status: WaterFormStatus
  description: string
  weeklyGoalHitRate: number
  streakDays: number
  trendDirection: 'up' | 'flat' | 'down'
}

export type WaterEvaluationSummary = {
  goalCompletionRate: number
  weeklyConsistency: number
  streakMaintenanceDays: number
  recommendationFollowThroughRate: number
  effectivenessScore: number
  formula: string
}

export type BuildWaterAnalyticsInput = {
  entries: WaterIntakeEntry[]
  dailyGoalOz: number
  referenceDate: string
  trainingIntent?: TrainingIntent
  /**
   * Canonical Consistency Engine result for this habit (Consistency Contract
   * § Engine Ownership). Optional and additive: Water analytics consumers
   * (coaching, current-form, evaluation) consume it directly when supplied
   * by the caller (avoiding a second evaluation pass); when omitted each
   * consumer evaluates the engine itself from `entries`/`dailyGoalOz`/
   * `referenceDate` rather than falling back to a parallel streak calculation.
   */
  consistency?: ConsistencyResult
}
