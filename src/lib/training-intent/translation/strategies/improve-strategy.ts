import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import type {
  RecommendationTranslationInput,
  RecommendationTranslationPlan,
  TranslatedRecommendation,
} from '../types'
import type { IntentTranslationStrategy } from './types'

function passThrough(
  recommendations: PracticeRecommendation[]
): TranslatedRecommendation[] {
  return recommendations.map((recommendation) => ({
    recommendation,
    prescriptionModifier: {},
  }))
}

function buildPlan(
  input: RecommendationTranslationInput,
  strategyId: string,
  translatedRecommendations: TranslatedRecommendation[],
  summaryNotes: string[],
  sequencingPreference: RecommendationTranslationPlan['sequencingPreference'] = 'default'
): RecommendationTranslationPlan {
  return {
    intent: input.intent,
    strategyId,
    translatedRecommendations,
    recommendations: translatedRecommendations.map((entry) => entry.recommendation),
    sequencingPreference,
    summaryNotes,
  }
}

/** Preserve reconciled recommendations — baseline Improve behavior. */
export const improveStrategy: IntentTranslationStrategy = {
  id: 'improve-passthrough',
  translate(input) {
    return buildPlan(
      input,
      'improve-passthrough',
      passThrough(input.recommendations),
      ['Improve intent: full weakness-focused prescription (unchanged).']
    )
  },
}
