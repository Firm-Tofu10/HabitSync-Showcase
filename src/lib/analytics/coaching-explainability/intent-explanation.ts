import { TRAINING_INTENT_DEFINITIONS } from '@/lib/training-intent/types'
import type { TrainingIntent } from '@/lib/training-intent/types'
import type { RecommendationTranslationPlan } from '@/lib/analytics/recommendation-translation/types'

import type { CoachingReason } from './types'

const INTENT_BEHAVIOR: Record<TrainingIntent, string> = {
  WARMUP:
    'Warm-up intent favors short, low-fatigue activation before another activity.',
  IMPROVE:
    'Improve intent uses full weakness-focused prescription (baseline coaching behavior).',
  MAINTAIN:
    'Maintain intent reduces volume and prefers lower-fatigue scenarios to preserve skill.',
  INTENSIVE:
    'Intensive intent allows expanded volume and higher-fatigue sequencing.',
}

export function buildIntentReasons(
  intent: TrainingIntent,
  translationStrategyId?: string
): CoachingReason[] {
  const definition = TRAINING_INTENT_DEFINITIONS.find((entry) => entry.id === intent)
  const label = definition?.label ?? intent

  const reasons: CoachingReason[] = [
    {
      type: 'intent',
      text: `Today's intent is ${label}.`,
      evidence: definition ? [definition.goal] : undefined,
    },
    {
      type: 'intent',
      text: INTENT_BEHAVIOR[intent],
    },
  ]

  if (translationStrategyId && translationStrategyId !== 'improve-passthrough') {
    reasons.push({
      type: 'intent',
      text: `Translation strategy applied: ${translationStrategyId.replace(/-/g, ' ')}.`,
    })
  }

  return reasons
}

export function buildTranslationSummaryReasons(
  summaryNotes: string[]
): CoachingReason[] {
  return summaryNotes.slice(0, 2).map((note) => ({
    type: 'intent',
    text: note,
  }))
}

export function getIntentLabel(intent: TrainingIntent): string {
  return TRAINING_INTENT_DEFINITIONS.find((entry) => entry.id === intent)?.label ?? intent
}

// Re-export for tests — translation plan type used in build-explanation
export type { RecommendationTranslationPlan }
