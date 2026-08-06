import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { CoachNarrative } from '@/lib/analytics/ai-coaching'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import type { CoachingExplainabilityPlan } from '@/lib/analytics/coaching-explainability/types'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'
import type { DailyCoachingSummary } from '@/lib/analytics/daily-coaching-summary'
import type { EvaluationDashboard } from '@/lib/analytics/evaluation-framework'
import type { WeaknessFinding } from '@/lib/analytics/weakness-findings'
import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult } from '@/lib/health'
import type { PerformanceResult } from '@/lib/performance'
import type { ReadinessResult } from '@/lib/readiness'
import type { SkillResult } from '@/lib/skill'
import type { TrainingIntentResult } from '@/lib/training-intent/types'

export const COACHING_ENGINE_VERSION = 'coaching-v1'

export type CoachingEvaluationContext = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string
}

export type CoachingEffectivenessSummary = {
  score: number
  followThroughRate: number
  weaknessResolutionRate: number
  averageImprovementPercent: number
}

export type CoachingMetricComponent = {
  id: string
  labelKey: string
  rawValue: number | string | null
  explanation: string
}

export type CoachingEvidence = {
  evaluatedAt: string
  components: CoachingMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type CoachingResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  prescription: CoachingPrescriptionPlan
  prioritizedFindings: WeaknessFinding[]
  dailySummary: DailyCoachingSummary
  explainability: CoachingExplainabilityPlan
  effectiveness?: CoachingEffectivenessSummary
  /** Reconciled coaching insights from the Aim pipeline. */
  insights: CoachingInsight[]
  /** Reconciled coach narratives from the Aim pipeline. */
  narratives: CoachNarrative[]
  /** Full evaluation dashboard when produced by the Aim pipeline. */
  evaluationDashboard?: EvaluationDashboard
  confidence: number

  evidence: CoachingEvidence
  engineVersion: string
}

export type HabitCoachingSignals = {
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  trainingIntent: TrainingIntentResult
  readiness: ReadinessResult
}
