import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { TrainingIntent } from '@/lib/training-intent/types'

/** Static fatigue cost tier for prescription scenarios. */
export type FatigueCost = 'LOW' | 'MEDIUM' | 'HIGH'

/** Scenario-level coaching prescription — volume and fatigue metadata only. */
export type CoachingPrescription = {
  scenario: string
  category: ScenarioCategory
  fatigueCost: FatigueCost
  suggestedRunsMin: number
  suggestedRunsMax: number
  rationale: string
}

/** Recommendation enriched with scenario prescriptions (does not alter base recommendation). */
export type PrescribedRecommendation = {
  recommendation: PracticeRecommendation
  prescriptions: CoachingPrescription[]
}

/** Full prescription plan for display and session ordering. */
export type CoachingPrescriptionPlan = {
  prescribedRecommendations: PrescribedRecommendation[]
  sessionSequence: CoachingPrescription[]
  /** Present when built from a Recommendation Translation Plan (Phase 6A). */
  translation?: {
    intent: TrainingIntent
    strategyId: string
    summaryNotes: string[]
  }
  /** Present when built from Scenario Selection (Phase 6B). */
  selection?: {
    strategyId: string
    diversifiedCount: number
  }
}
