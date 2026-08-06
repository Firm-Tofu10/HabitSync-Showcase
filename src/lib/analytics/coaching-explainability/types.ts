import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'
import type { ScenarioSelectionPlan } from '@/lib/analytics/scenario-selection/types'
import type { TrainingIntent } from '@/lib/training-intent/types'

export type ExplanationType =
  | 'category'
  | 'scenario'
  | 'intent'
  | 'prescription'
  | 'fatigue'
  | 'confidence'
  | 'volume'
  | 'alternative'

export type CoachingReason = {
  type: ExplanationType
  text: string
  evidence?: string[]
}

/**
 * Structured explanation for one practice recommendation block.
 * Read-only transparency — does not influence coaching decisions.
 */
export type CoachingExplanation = {
  category: ScenarioCategory
  scenario: string
  priority: number
  reasons: CoachingReason[]
  confidenceSummary?: string
  alternativeScenarios: string[]
  alternativeReasoning?: string
  futureNotes: string[]
}

export type CoachingExplainabilityPlan = {
  intent: TrainingIntent
  explanations: CoachingExplanation[]
  /** Aggregated bullet reasons for lightweight UI (top priority first). */
  headlineReasons: string[]
}

export type BuildExplainabilityInput = {
  intent: TrainingIntent
  selectionPlan: ScenarioSelectionPlan
  prescriptionPlan: CoachingPrescriptionPlan
}
