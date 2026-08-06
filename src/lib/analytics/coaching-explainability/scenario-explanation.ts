import type { DiversifiedRecommendation } from '@/lib/analytics/scenario-selection/types'

import type { CoachingReason } from './types'

export function buildScenarioReasons(
  diversified: DiversifiedRecommendation
): CoachingReason[] {
  const { selection, pool, translationNote } = diversified
  const reasons: CoachingReason[] = [
    {
      type: 'scenario',
      text: `Selected scenario: ${selection.selectedScenario} (${selection.tier} tier from ${pool.poolId}).`,
      evidence: [selection.selectionReason],
    },
  ]

  if (translationNote) {
    reasons.push({
      type: 'scenario',
      text: translationNote,
    })
  }

  if (diversified.prescriptionModifier.maxFatigueCost) {
    reasons.push({
      type: 'scenario',
      text: `Scenario pool filtered to ${diversified.prescriptionModifier.maxFatigueCost} fatigue or lower for today's intent.`,
    })
  }

  return reasons
}

export function buildAlternativeExplanation(
  diversified: DiversifiedRecommendation
): {
  alternativeScenarios: string[]
  alternativeReasoning?: string
} {
  const alternatives = diversified.selection.alternatives

  if (alternatives.length === 0) {
    return { alternativeScenarios: [] }
  }

  return {
    alternativeScenarios: alternatives.slice(0, 5),
    alternativeReasoning: `Other scenarios in the ${diversified.pool.poolId} pool could satisfy this ${diversified.recommendation.category} objective on a future session.`,
  }
}
