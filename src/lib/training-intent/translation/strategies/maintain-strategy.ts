import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import { preferScenariosByFatigue } from '../scenario-preference'
import type {
  RecommendationTranslationInput,
  TranslatedRecommendation,
} from '../types'
import type { IntentTranslationStrategy } from './types'

const MAINTAIN_MAX_RECOMMENDATIONS = 2
const MAINTAIN_MAX_FATIGUE = 'MEDIUM' as const

function trimRecommendation(
  recommendation: PracticeRecommendation
): TranslatedRecommendation {
  const suggestedScenarios = preferScenariosByFatigue(
    recommendation.suggestedScenarios,
    MAINTAIN_MAX_FATIGUE
  ).slice(0, 2)

  return {
    recommendation: {
      ...recommendation,
      suggestedScenarios,
      reason: `${recommendation.reason} (maintenance volume)`,
      reasons: [...recommendation.reasons, 'Maintenance: reduced volume and lower-fatigue scenarios'],
    },
    prescriptionModifier: {
      runsMaxDelta: -1,
      maxFatigueCost: MAINTAIN_MAX_FATIGUE,
    },
    translationNote: 'Maintenance — preserve skill with lower fatigue and fewer runs.',
  }
}

function buildMaintainPlan(input: RecommendationTranslationInput) {
  const sorted = [...input.recommendations].sort(
    (a, b) => a.priority - b.priority
  )
  const selected = sorted.slice(0, MAINTAIN_MAX_RECOMMENDATIONS)
  const translated = selected.map(trimRecommendation)

  return {
    intent: input.intent,
    strategyId: 'maintain-retention',
    translatedRecommendations: translated,
    recommendations: translated.map((entry) => entry.recommendation),
    sequencingPreference: 'prefer_low_fatigue_first' as const,
    summaryNotes: [
      'Maintain intent: limited to top priorities with lower-fatigue scenarios.',
      `Capped at ${MAINTAIN_MAX_RECOMMENDATIONS} practice blocks with reduced run volume.`,
    ],
  }
}

/** Retention-focused translation — demonstrates intent-aware coaching architecture. */
export const maintainStrategy: IntentTranslationStrategy = {
  id: 'maintain-retention',
  translate: buildMaintainPlan,
}
