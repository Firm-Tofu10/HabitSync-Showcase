import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import { preferScenariosByFatigue } from '../scenario-preference'
import type {
  RecommendationTranslationInput,
  TranslatedRecommendation,
} from '../types'
import type { IntentTranslationStrategy } from './types'

const WARMUP_MAX_RECOMMENDATIONS = 2
const WARMUP_MAX_FATIGUE = 'LOW' as const

function toWarmupBlock(
  recommendation: PracticeRecommendation
): TranslatedRecommendation {
  const suggestedScenarios = preferScenariosByFatigue(
    recommendation.suggestedScenarios,
    WARMUP_MAX_FATIGUE
  ).slice(0, 1)

  return {
    recommendation: {
      ...recommendation,
      suggestedScenarios,
      reason: 'Activation before gameplay — familiar low-fatigue scenario.',
      reasons: ['Warm-up: readiness and confidence, not weakness grinding.'],
    },
    prescriptionModifier: {
      runsMinDelta: -1,
      runsMaxDelta: -2,
      maxFatigueCost: WARMUP_MAX_FATIGUE,
    },
    translationNote: 'Warm-up — short activation block only.',
  }
}

export const warmupStrategy: IntentTranslationStrategy = {
  id: 'warmup-activation',
  translate(input) {
    const sorted = [...input.recommendations].sort(
      (a, b) => a.priority - b.priority
    )
    const selected = sorted.slice(0, WARMUP_MAX_RECOMMENDATIONS)
    const translated = selected.map(toWarmupBlock)

    return {
      intent: input.intent,
      strategyId: 'warmup-activation',
      translatedRecommendations: translated,
      recommendations: translated.map((entry) => entry.recommendation),
      sequencingPreference: 'prefer_low_fatigue_first',
      summaryNotes: [
        'Warm-up intent: low-fatigue activation scenarios only.',
        'Reduced volume — prepare for another activity, not skill growth today.',
      ],
    }
  },
}
