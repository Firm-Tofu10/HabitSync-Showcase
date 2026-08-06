import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import { translateRecommendationsForIntent } from '@/lib/analytics/recommendation-translation'
import type { RecommendationTranslationPlan } from '@/lib/analytics/recommendation-translation/types'
import type { PrescriptionModifier } from '@/lib/analytics/recommendation-translation/types'
import type { ScenarioSelectionPlan } from '@/lib/analytics/scenario-selection/types'

import { buildPrescriptionForScenario } from './prescription-catalog'
import { applyPrescriptionModifier } from './apply-prescription-modifier'
import { sequencePrescriptions } from './sequence-prescriptions'
import type {
  CoachingPrescriptionPlan,
  PrescribedRecommendation,
} from './types'

/**
 * Attach fatigue cost and suggested volume to each recommended scenario.
 * Does not modify weakness detection, reconciliation, or base recommendations.
 */
export function buildPrescribedRecommendation(
  recommendation: PracticeRecommendation,
  modifier: PrescriptionModifier = {}
): PrescribedRecommendation {
  const scenarios =
    recommendation.suggestedScenarios.length > 0
      ? recommendation.suggestedScenarios
      : []

  const prescriptions = scenarios.map((scenario) =>
    applyPrescriptionModifier(
      buildPrescriptionForScenario(scenario, recommendation.category),
      modifier
    )
  )

  return {
    recommendation,
    prescriptions,
  }
}

function buildPlanFromScenarioSelection(
  selectionPlan: ScenarioSelectionPlan
): CoachingPrescriptionPlan {
  const prescribedRecommendations = selectionPlan.diversifiedRecommendations.map(
    ({ recommendation, prescriptionModifier }) =>
      buildPrescribedRecommendation(recommendation, prescriptionModifier)
  )

  const primaryPrescriptions = prescribedRecommendations.flatMap((entry) =>
    entry.prescriptions.length > 0 ? [entry.prescriptions[0]] : []
  )

  return {
    prescribedRecommendations,
    sessionSequence: sequencePrescriptions(primaryPrescriptions, {
      preference: selectionPlan.sequencingPreference,
    }),
    translation: {
      intent: selectionPlan.intent,
      strategyId: selectionPlan.translationStrategyId,
      summaryNotes: selectionPlan.summaryNotes,
    },
    selection: {
      strategyId: selectionPlan.selectionStrategyId,
      diversifiedCount: selectionPlan.diversifiedRecommendations.length,
    },
  }
}

function buildPlanFromTranslation(
  translationPlan: RecommendationTranslationPlan
): CoachingPrescriptionPlan {
  const prescribedRecommendations = translationPlan.translatedRecommendations.map(
    ({ recommendation, prescriptionModifier }) =>
      buildPrescribedRecommendation(recommendation, prescriptionModifier)
  )

  const primaryPrescriptions = prescribedRecommendations.flatMap((entry) =>
    entry.prescriptions.length > 0 ? [entry.prescriptions[0]] : []
  )

  return {
    prescribedRecommendations,
    sessionSequence: sequencePrescriptions(primaryPrescriptions, {
      preference: translationPlan.sequencingPreference,
    }),
    translation: {
      intent: translationPlan.intent,
      strategyId: translationPlan.strategyId,
      summaryNotes: translationPlan.summaryNotes,
    },
  }
}

function isScenarioSelectionPlan(
  input: unknown
): input is ScenarioSelectionPlan {
  return (
    typeof input === 'object' &&
    input !== null &&
    'selectionStrategyId' in input &&
    'diversifiedRecommendations' in input
  )
}

/**
 * Build the full coaching prescription plan from scenario selection, translation, or raw recommendations.
 */
export function buildCoachingPrescriptionPlan(
  input:
    | PracticeRecommendation[]
    | RecommendationTranslationPlan
    | ScenarioSelectionPlan
): CoachingPrescriptionPlan {
  if (isScenarioSelectionPlan(input)) {
    return buildPlanFromScenarioSelection(input)
  }

  if (!Array.isArray(input)) {
    return buildPlanFromTranslation(input)
  }

  return buildPlanFromTranslation(
    translateRecommendationsForIntent({
      intent: 'IMPROVE',
      recommendations: input,
    })
  )
}

export function formatSuggestedVolume(prescription: {
  suggestedRunsMin: number
  suggestedRunsMax: number
}): string {
  if (prescription.suggestedRunsMin === prescription.suggestedRunsMax) {
    return `${prescription.suggestedRunsMin} runs`
  }

  return `${prescription.suggestedRunsMin}–${prescription.suggestedRunsMax} runs`
}
