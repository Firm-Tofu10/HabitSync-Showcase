import type { TranslatedRecommendation } from '@/lib/analytics/recommendation-translation/types'
import {
  buildScenarioIntelligenceFromTranslation,
  getProfileForScenario,
} from '@/lib/analytics/scenario-intelligence'
import type { ScenarioIntelligenceContext } from '@/lib/analytics/scenario-intelligence/types'

import { buildScenarioPool } from './build-scenario-pool'
import {
  DETERMINISTIC_SELECTION_STRATEGY_ID,
  selectScenarioFromPool,
} from './select-from-pool'
import type { ScenarioSelectionInput, ScenarioSelectionPlan } from './types'

function applySelectionToRecommendation(
  translated: TranslatedRecommendation,
  input: ScenarioSelectionInput,
  intelligence: ScenarioIntelligenceContext
) {
  const pool = buildScenarioPool(
    translated.recommendation.category,
    translated.recommendation.suggestedScenarios
  )

  const selection = selectScenarioFromPool({
    pool,
    intent: input.translationPlan.intent,
    prescriptionModifier: translated.prescriptionModifier,
    logs: input.logs,
    referenceDate: input.referenceDate,
  })

  const recommendation = {
    ...translated.recommendation,
    suggestedScenarios: [selection.selectedScenario],
  }

  return {
    recommendation,
    prescriptionModifier: translated.prescriptionModifier,
    translationNote: translated.translationNote,
    pool,
    selection,
    scenarioProfile: getProfileForScenario(
      intelligence,
      selection.selectedScenario
    ),
  }
}

/**
 * Resolve scenario pools and pick one deterministic scenario per recommendation.
 * Sits after Scenario Intelligence (6C) and Recommendation Translation (6A), before Prescription.
 */
export function applyScenarioSelection(
  input: ScenarioSelectionInput
): ScenarioSelectionPlan {
  const intelligence =
    input.intelligenceContext ??
    buildScenarioIntelligenceFromTranslation(input.translationPlan)

  const diversifiedRecommendations = input.translationPlan.translatedRecommendations.map(
    (translated) => applySelectionToRecommendation(translated, input, intelligence)
  )

  const summaryNotes = [
    ...input.translationPlan.summaryNotes,
    `Scenario intelligence: ${Object.keys(intelligence.profilesByScenario).length} profile(s) resolved.`,
    `Scenario diversity: ${DETERMINISTIC_SELECTION_STRATEGY_ID} applied per category pool.`,
  ]

  if (diversifiedRecommendations.length > 0) {
    const sample = diversifiedRecommendations[0]!
    summaryNotes.push(
      `Example — ${sample.recommendation.category}: pool of ${sample.pool.entries.length} scenario(s), selected "${sample.selection.selectedScenario}".`
    )
  }

  return {
    intent: input.translationPlan.intent,
    translationStrategyId: input.translationPlan.strategyId,
    selectionStrategyId: DETERMINISTIC_SELECTION_STRATEGY_ID,
    diversifiedRecommendations,
    recommendations: diversifiedRecommendations.map((entry) => entry.recommendation),
    sequencingPreference: input.translationPlan.sequencingPreference,
    summaryNotes,
    intelligence,
  }
}
