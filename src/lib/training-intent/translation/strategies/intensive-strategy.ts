import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import type {
  RecommendationTranslationInput,
  TranslatedRecommendation,
} from '../types'
import type { IntentTranslationStrategy } from './types'

function toIntensiveBlock(
  recommendation: PracticeRecommendation
): TranslatedRecommendation {
  return {
    recommendation: {
      ...recommendation,
      suggestedScenarios: recommendation.suggestedScenarios.slice(0, 3),
      reasons: [...recommendation.reasons, 'Intensive: expanded volume for adaptation.'],
    },
    prescriptionModifier: {
      runsMaxDelta: 1,
    },
    translationNote: 'Intensive — higher volume; temporary score drops acceptable.',
  }
}

export const intensiveStrategy: IntentTranslationStrategy = {
  id: 'intensive-adaptation',
  translate(input) {
    const translated = input.recommendations.map(toIntensiveBlock)

    return {
      intent: input.intent,
      strategyId: 'intensive-adaptation',
      translatedRecommendations: translated,
      recommendations: translated.map((entry) => entry.recommendation),
      sequencingPreference: 'allow_consecutive_high',
      summaryNotes: [
        'Intensive intent: expanded run volume on weakness-focused blocks.',
        'High-fatigue sequencing allowed — monitor for collapse.',
      ],
    }
  },
}
