import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import type { ReadinessProfile, TrainingIntent } from '../types'
import type { WarmupProfileV2 } from '../warmup-profile-v2'
import { buildWarmupDiminishingReturnsProfile } from './diminishing-returns'
import { adaptWarmupOptimizationForIntent } from './intent-adaptation'
import { buildPersonalWarmupSequence } from './personal-sequence'
import { buildReadyToPlayAssessment } from './ready-to-play'
import { buildScenarioWarmupEffectiveness } from './scenario-effectiveness'
import type {
  PersonalWarmupOptimizationInput,
  PersonalWarmupSummary,
} from './types'
import type { PracticeBlock } from '@/lib/analytics/session-context'

function collectSuggestedScenarios(
  recommendations: PracticeRecommendation[] | undefined
): string[] {
  if (!recommendations) return []
  return recommendations.flatMap((rec) => rec.suggestedScenarios).slice(0, 6)
}

/**
 * Orchestrate personalized warm-up optimization from existing analytics inputs.
 */
export function buildPersonalWarmupSummary(input: {
  practiceBlocks: PracticeBlock[]
  warmupProfile: WarmupProfileV2
  readiness: ReadinessProfile
  intent: TrainingIntent
  recommendations?: PracticeRecommendation[]
  priorityCategories?: PersonalWarmupOptimizationInput['priorityCategories']
}): PersonalWarmupSummary {
  const diminishingReturns = buildWarmupDiminishingReturnsProfile(
    input.practiceBlocks
  )

  const sequence = buildPersonalWarmupSequence({
    practiceBlocks: input.practiceBlocks,
    warmupProfile: input.warmupProfile,
    readinessScore: input.readiness.score,
    readinessState: input.readiness.state,
    readinessConfidence: input.readiness.confidence,
    diminishingReturns,
    suggestedScenarios: collectSuggestedScenarios(input.recommendations),
    priorityCategories: input.priorityCategories,
  })

  const readyToPlay = buildReadyToPlayAssessment({
    readiness: input.readiness,
    sequence,
    diminishingReturns,
    warmupProfile: input.warmupProfile,
  })

  const intentAdaptation = adaptWarmupOptimizationForIntent({
    intent: input.intent,
    sequence,
    readyToPlay,
    recommendedStopPoint: diminishingReturns.recommendedStopPoint,
  })

  const topScenarios = buildScenarioWarmupEffectiveness(input.practiceBlocks).slice(
    0,
    5
  )

  const headline =
    readyToPlay.state === 'READY'
      ? 'You appear ready to play — warm-up can stay minimal.'
      : readyToPlay.state === 'OVERWARMED'
        ? 'Stop warming up soon — additional runs may hurt quality.'
        : `Follow your personal sequence — expected readiness ~${intentAdaptation.sequence.estimatedReadinessScore}%.`

  return {
    sequence: intentAdaptation.sequence,
    readyToPlay,
    diminishingReturns,
    topScenarios,
    slowestCategories: input.warmupProfile.slowestCategories,
    fastestCategories: input.warmupProfile.fastestCategories,
    intentAdaptation,
    headline,
  }
}

export function buildPersonalWarmupOptimization(
  input: PersonalWarmupOptimizationInput & {
    readiness: ReadinessProfile
    recommendations?: PracticeRecommendation[]
  }
): PersonalWarmupSummary {
  return buildPersonalWarmupSummary({
    practiceBlocks: input.practiceBlocks,
    warmupProfile: input.warmupProfile,
    readiness: input.readiness,
    intent: input.intent,
    recommendations: input.recommendations,
    priorityCategories: input.priorityCategories,
  })
}
