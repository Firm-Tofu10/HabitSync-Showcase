import { describe, expect, it } from 'vitest'

import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import { buildCoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription'
import { translateRecommendationsForIntent } from './translate-recommendations'

function recommendation(
  category: PracticeRecommendation['category'],
  scenarios: string[],
  priority: number
): PracticeRecommendation {
  return {
    category,
    priority,
    recommendationScore: 50,
    recommendationType: 'recover',
    reason: 'Test recommendation',
    reasons: ['Test'],
    suggestedScenarios: scenarios,
    supportingEvidence: [],
    weaknessScore: 40,
    severity: 'medium',
  }
}

describe('translateRecommendationsForIntent', () => {
  const base = [
    recommendation('tracking', ['Smooth Tracking', 'Smooth Vertical Tracking'], 1),
    recommendation('movement', ['fuglaaXYShortstrafes'], 2),
    recommendation('clicking', ['Tile Frenzy Mini'], 3),
  ]

  it('passes through all recommendations for IMPROVE', () => {
    const plan = translateRecommendationsForIntent({
      intent: 'IMPROVE',
      recommendations: base,
    })

    expect(plan.strategyId).toBe('improve-passthrough')
    expect(plan.recommendations).toHaveLength(3)
    expect(plan.recommendations[0]?.suggestedScenarios).toEqual([
      'Smooth Tracking',
      'Smooth Vertical Tracking',
    ])
  })

  it('limits and adjusts recommendations for MAINTAIN', () => {
    const plan = translateRecommendationsForIntent({
      intent: 'MAINTAIN',
      recommendations: base,
    })

    expect(plan.strategyId).toBe('maintain-retention')
    expect(plan.recommendations).toHaveLength(2)
    expect(plan.translatedRecommendations[0]?.prescriptionModifier.runsMaxDelta).toBe(-1)
    expect(plan.sequencingPreference).toBe('prefer_low_fatigue_first')
  })

  it('prefers low-fatigue scenarios for WARMUP', () => {
    const plan = translateRecommendationsForIntent({
      intent: 'WARMUP',
      recommendations: base,
    })

    expect(plan.strategyId).toBe('warmup-activation')
    expect(plan.recommendations.length).toBeLessThanOrEqual(2)
    expect(plan.translatedRecommendations[0]?.prescriptionModifier.maxFatigueCost).toBe(
      'LOW'
    )
  })

  it('expands volume for INTENSIVE', () => {
    const plan = translateRecommendationsForIntent({
      intent: 'INTENSIVE',
      recommendations: base,
    })

    expect(plan.strategyId).toBe('intensive-adaptation')
    expect(plan.recommendations).toHaveLength(3)
    expect(plan.translatedRecommendations[0]?.prescriptionModifier.runsMaxDelta).toBe(1)
    expect(plan.sequencingPreference).toBe('allow_consecutive_high')
  })
})

describe('translation → prescription integration', () => {
  it('produces lower run caps for MAINTAIN than IMPROVE on same input', () => {
    const input = [
      recommendation('movement', ['fuglaaXYShortstrafes'], 1),
    ]

    const improvePlan = buildCoachingPrescriptionPlan(
      translateRecommendationsForIntent({ intent: 'IMPROVE', recommendations: input })
    )
    const maintainPlan = buildCoachingPrescriptionPlan(
      translateRecommendationsForIntent({ intent: 'MAINTAIN', recommendations: input })
    )

    const improveMax =
      improvePlan.prescribedRecommendations[0]?.prescriptions[0]?.suggestedRunsMax
    const maintainMax =
      maintainPlan.prescribedRecommendations[0]?.prescriptions[0]?.suggestedRunsMax

    expect(improveMax).toBeDefined()
    expect(maintainMax).toBeDefined()
    expect(maintainMax!).toBeLessThan(improveMax!)
    expect(maintainPlan.translation?.intent).toBe('MAINTAIN')
  })

  it('remains backward compatible when passing raw recommendations array', () => {
    const plan = buildCoachingPrescriptionPlan([
      recommendation('clicking', ['Tile Frenzy Mini'], 1),
    ])

    expect(plan.prescribedRecommendations).toHaveLength(1)
    expect(plan.translation?.strategyId).toBe('improve-passthrough')
  })
})
