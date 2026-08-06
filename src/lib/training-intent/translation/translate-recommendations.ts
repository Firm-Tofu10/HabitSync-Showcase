import type { TrainingIntent } from '@/lib/training-intent/types'

import type { RecommendationTranslationInput, RecommendationTranslationPlan } from './types'
import { improveStrategy } from './strategies/improve-strategy'
import { intensiveStrategy } from './strategies/intensive-strategy'
import { maintainStrategy } from './strategies/maintain-strategy'
import { warmupStrategy } from './strategies/warmup-strategy'
import type { IntentTranslationStrategy } from './strategies/types'

const STRATEGY_BY_INTENT: Record<TrainingIntent, IntentTranslationStrategy> = {
  IMPROVE: improveStrategy,
  MAINTAIN: maintainStrategy,
  WARMUP: warmupStrategy,
  INTENSIVE: intensiveStrategy,
}

/**
 * Translate reconciled practice recommendations for today's Training Intent.
 * Does not modify weakness detection or recommendation scoring.
 */
export function translateRecommendationsForIntent(
  input: RecommendationTranslationInput
): RecommendationTranslationPlan {
  const strategy = STRATEGY_BY_INTENT[input.intent] ?? improveStrategy
  return strategy.translate(input)
}

export function getIntentTranslationStrategy(
  intent: TrainingIntent
): IntentTranslationStrategy {
  return STRATEGY_BY_INTENT[intent] ?? improveStrategy
}
