import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { UserTimeSettings } from '@/lib/logs'

import type { ExpectationHealthEvaluation, ExpectationHealthInput } from './expectation-health'

export type HealthState =
  | 'THRIVING'
  | 'STABLE'
  | 'AT_RISK'
  | 'DECLINING'
  | 'CRITICAL'

export type RecoveryPhase = 'stable' | 'recovering' | 'disrupted' | 'dormant'

export type CompletionEventType = 'session' | 'goal_met' | 'partial'

export type CompletionEvent = {
  performedDateKey: string
  eventType: CompletionEventType
}

export type FrequencySpec = {
  /** Target active days per 7-day week (e.g. 5 for aim training). */
  daysPerWeek: number
}

export type HealthEvaluationContext = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string
  timeSettings?: UserTimeSettings
  habitCreatedAt: string
  intendedFrequency: FrequencySpec
  /** Optional prior score for daily delta rate limiting (spec § score change rate limiting). */
  previousHealthScore?: number | null
  /** Expectation-aware evaluation inputs (health-v2). */
  expectationHealth?: ExpectationHealthInput
}

export type HabitBehavioralSignals = {
  performedDateKeys: string[]
  completionEvents: CompletionEvent[]

  completionRate7d: number
  completionRate30d: number
  completionRate90d: number

  missedSessionCount7d: number
  missedSessionCount30d: number
  daysSinceLastPerformed: number | null
  longestGapDays30d: number

  recoveryPhase: RecoveryPhase

  longTermConsistencyScore: number
  frequencyAdherence: number

  interSessionGapVariance: number
  weeklyVolumeVariance: number

  habitAgeDays: number

  archetypeBehavioralMetrics?: Record<string, number>
}

export type HealthTrend = {
  direction: 'improving' | 'stable' | 'declining' | 'insufficient_data'
  delta30d: number
  descriptionKey: string
}

export type HealthRiskIndicator = {
  id: string
  severity: 'info' | 'warning' | 'critical'
  messageKey: string
  evidenceRefs: string[]
}

export type HealthScoreComponent = {
  id: string
  labelKey: string
  weight: number
  rawValue: number
  weightedContribution: number
  explanation: string
}

export type HealthEvidence = {
  evaluatedAt: string
  components: HealthScoreComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type ConfidenceLevel = 'high' | 'moderate' | 'low' | 'building'

export type HabitHealthResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  /** Authoritative current Health score. */
  healthScore: number
  healthState: HealthState

  /**
   * Historical context only — prior-day score used for daily rate limiting.
   * Null on first evaluation. Never a second source of truth for display.
   */
  previousHealthScore?: number | null

  stability: number
  trend: HealthTrend
  confidence: number
  confidenceLevel: ConfidenceLevel
  riskIndicators: HealthRiskIndicator[]
  evidence: HealthEvidence
  expectationEvaluation?: ExpectationHealthEvaluation

  engineVersion: string
}

/** Component weights — spec Phase 2 placeholders (tuning gated to Phase 4). */
export const HEALTH_COMPONENT_WEIGHTS = {
  longTermConsistency: 0.3,
  stability: 0.25,
  frequencyAdherence: 0.2,
  recovery: 0.15,
  recency: 0.1,
} as const

export const HEALTH_ENGINE_VERSION = 'health-v2'

/** Max daily health score change unless habit is new (spec § score change rate limiting). */
export const HEALTH_DAILY_DELTA_CAP = 3

export const NEW_HABIT_GRACE_DAYS = 14
