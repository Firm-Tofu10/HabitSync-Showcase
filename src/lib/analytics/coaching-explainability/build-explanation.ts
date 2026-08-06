import { formatFatigueCostLabel } from '@/lib/analytics/coaching-prescription/fatigue-cost'
import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'
import type { ScenarioSelectionPlan } from '@/lib/analytics/scenario-selection/types'
import type { TrainingIntent } from '@/lib/training-intent/types'

import { buildConfidenceSummary, buildAlternativeConfidenceReason } from './confidence-explanation'
import { buildIntentReasons } from './intent-explanation'
import {
  buildCategoryReasons,
  buildFatigueReason,
  buildPrescriptionReason,
} from './reason-builders'
import {
  buildAlternativeExplanation,
  buildScenarioReasons,
} from './scenario-explanation'
import type {
  BuildExplainabilityInput,
  CoachingExplainabilityPlan,
  CoachingExplanation,
  CoachingReason,
} from './types'
import { buildVolumeReasons } from './volume-explanation'
import type { DiversifiedRecommendation } from '@/lib/analytics/scenario-selection/types'

function resolvePrescription(
  prescriptionPlan: CoachingPrescriptionPlan,
  category: string,
  scenario: string
) {
  const entry = prescriptionPlan.prescribedRecommendations.find(
    (item) => item.recommendation.category === category
  )
  if (!entry) return null

  return (
    entry.prescriptions.find((p) => p.scenario === scenario) ??
    entry.prescriptions[0] ??
    null
  )
}

function buildExplanationForDiversified(
  diversified: DiversifiedRecommendation,
  selectionPlan: ScenarioSelectionPlan,
  prescriptionPlan: CoachingPrescriptionPlan,
  intent: TrainingIntent
): CoachingExplanation {
  const { recommendation, prescriptionModifier } = diversified
  const scenario = diversified.selection.selectedScenario
  const prescription = resolvePrescription(
    prescriptionPlan,
    recommendation.category,
    scenario
  )

  const reasons: CoachingReason[] = [
    ...buildCategoryReasons(recommendation),
    ...buildIntentReasons(intent, selectionPlan.translationStrategyId),
    ...buildScenarioReasons(diversified),
    ...buildVolumeReasons(prescription, prescriptionModifier),
  ]

  if (prescription) {
    reasons.push(
      buildFatigueReason(
        formatFatigueCostLabel(prescription.fatigueCost),
        prescription.rationale
      )
    )
    reasons.push(buildPrescriptionReason(prescription.rationale))
  }

  const confidence = buildConfidenceSummary(diversified.scenarioProfile)
  reasons.push(...confidence.reasons)

  const altConfidence = buildAlternativeConfidenceReason(
    diversified.selection.alternatives.length
  )
  if (altConfidence) {
    reasons.push(altConfidence)
  }

  const { alternativeScenarios, alternativeReasoning } =
    buildAlternativeExplanation(diversified)

  return {
    category: recommendation.category,
    scenario,
    priority: recommendation.priority,
    reasons,
    confidenceSummary: confidence.summary,
    alternativeScenarios,
    alternativeReasoning,
    futureNotes: confidence.futureNotes,
  }
}

function buildHeadlineReasons(explanations: CoachingExplanation[]): string[] {
  const sorted = [...explanations].sort((a, b) => a.priority - b.priority)
  const primary = sorted[0]
  if (!primary) {
    return []
  }

  const bullets: string[] = []
  const seen = new Set<string>()

  function add(text: string) {
    if (seen.has(text)) return
    seen.add(text)
    bullets.push(text)
  }

  const topCategory = sorted[0]
  if (topCategory) {
    add(
      `${formatScenarioCategoryLabel(topCategory.category)} is currently your highest coaching priority among displayed blocks.`
    )
  }

  const intentReason = primary.reasons.find(
    (r) => r.type === 'intent' && r.text.startsWith("Today's intent")
  )
  if (intentReason) {
    add(intentReason.text)
  }

  const lowerFatigue = primary.reasons.find(
    (r) => r.type === 'scenario' && r.text.includes('filtered')
  )
  if (lowerFatigue) {
    add('A lower-fatigue scenario was selected.')
  }

  const volumeReduced = primary.reasons.find(
    (r) => r.type === 'volume' && r.text.includes('reduced')
  )
  if (volumeReduced) {
    add('Volume reduced to preserve consistency.')
  }

  if (primary.confidenceSummary) {
    add(primary.confidenceSummary)
  }

  return bullets.slice(0, 6)
}

/**
 * Build read-only explanations from existing pipeline outputs.
 * Does not modify coaching decisions.
 */
export function buildCoachingExplainabilityPlan(
  input: BuildExplainabilityInput
): CoachingExplainabilityPlan {
  const explanations = input.selectionPlan.diversifiedRecommendations
    .map((diversified) =>
      buildExplanationForDiversified(
        diversified,
        input.selectionPlan,
        input.prescriptionPlan,
        input.intent
      )
    )
    .sort((a, b) => a.priority - b.priority)

  return {
    intent: input.intent,
    explanations,
    headlineReasons: buildHeadlineReasons(explanations),
  }
}
