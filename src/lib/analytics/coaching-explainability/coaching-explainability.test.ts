import { describe, expect, it } from 'vitest'

import { buildCoachingPrescriptionPlan } from '../coaching-prescription'
import type { PracticeRecommendation } from '../practice-recommendations'
import { translateRecommendationsForIntent } from '../recommendation-translation'
import { applyScenarioSelection } from '../scenario-selection'
import { buildCoachingExplainabilityPlan } from './build-explanation'
import { buildCategoryReasons } from './reason-builders'
import { buildIntentReasons, getIntentLabel } from './intent-explanation'
import { buildConfidenceSummary } from './confidence-explanation'
import { buildVolumeReasons } from './volume-explanation'

function recommendation(
  category: PracticeRecommendation['category'],
  priority: number,
  scenarios: string[]
): PracticeRecommendation {
  return {
    category,
    priority,
    recommendationScore: 50,
    recommendationType: 'recover',
    reason: 'Declining accuracy trend',
    reasons: ['Declining accuracy trend', 'Neglected category'],
    suggestedScenarios: scenarios,
    supportingEvidence: [{ label: 'Sessions', value: '3 in 14 days' }],
    weaknessScore: 40,
    severity: 'medium',
  }
}

function buildPipeline(intent: 'IMPROVE' | 'MAINTAIN' | 'WARMUP' | 'INTENSIVE') {
  const recommendations = [
    recommendation('tracking', 1, ['Smooth Tracking']),
    recommendation('movement', 2, ['fuglaaXYShortstrafes']),
  ]

  const translationPlan = translateRecommendationsForIntent({
    intent,
    recommendations,
  })

  const selectionPlan = applyScenarioSelection({
    translationPlan,
    logs: [],
  })

  const prescriptionPlan = buildCoachingPrescriptionPlan(selectionPlan)

  return { translationPlan, selectionPlan, prescriptionPlan }
}

describe('buildCategoryReasons', () => {
  it('includes priority and weakness reasons', () => {
    const rec = recommendation('tracking', 1, ['Smooth Tracking'])
    const reasons = buildCategoryReasons(rec)

    expect(reasons.some((r) => r.type === 'category')).toBe(true)
    expect(reasons[0]?.text).toContain('Tracking')
    expect(reasons[0]?.text).toContain('priority 1')
  })
})

describe('buildIntentReasons', () => {
  it('labels intent from training intent definitions', () => {
    const reasons = buildIntentReasons('MAINTAIN', 'maintain-modifier')

    expect(reasons[0]?.text).toBe("Today's intent is Maintain.")
    expect(reasons.some((r) => r.text.includes('Translation strategy'))).toBe(true)
    expect(getIntentLabel('MAINTAIN')).toBe('Maintain')
  })
})

describe('buildConfidenceSummary', () => {
  it('returns low confidence when profile is missing', () => {
    const result = buildConfidenceSummary(undefined)

    expect(result.summary).toContain('Low')
    expect(result.futureNotes.length).toBeGreaterThan(0)
  })
})

describe('buildCoachingExplainabilityPlan', () => {
  it('produces explanations per diversified recommendation', () => {
    const { selectionPlan, prescriptionPlan } = buildPipeline('IMPROVE')

    const plan = buildCoachingExplainabilityPlan({
      intent: 'IMPROVE',
      selectionPlan,
      prescriptionPlan,
    })

    expect(plan.explanations).toHaveLength(
      selectionPlan.diversifiedRecommendations.length
    )
    expect(plan.explanations[0]?.reasons.length).toBeGreaterThan(0)
    expect(plan.headlineReasons.length).toBeGreaterThan(0)
    expect(plan.headlineReasons[0]).toContain('highest coaching priority')
  })

  it('includes maintain-specific volume and fatigue hints in headlines', () => {
    const { selectionPlan, prescriptionPlan } = buildPipeline('MAINTAIN')

    const plan = buildCoachingExplainabilityPlan({
      intent: 'MAINTAIN',
      selectionPlan,
      prescriptionPlan,
    })

    expect(plan.headlineReasons.some((r) => r.includes('Maintain'))).toBe(true)
  })

  it('does not mutate prescription or selection outputs', () => {
    const { selectionPlan, prescriptionPlan } = buildPipeline('IMPROVE')

    const selectionSnapshot = JSON.stringify(selectionPlan)
    const prescriptionSnapshot = JSON.stringify(prescriptionPlan)

    buildCoachingExplainabilityPlan({
      intent: 'IMPROVE',
      selectionPlan,
      prescriptionPlan,
    })

    expect(JSON.stringify(selectionPlan)).toBe(selectionSnapshot)
    expect(JSON.stringify(prescriptionPlan)).toBe(prescriptionSnapshot)
  })

  it('resolves volume reasons from prescription and modifier', () => {
    const { selectionPlan, prescriptionPlan } = buildPipeline('MAINTAIN')
    const diversified = selectionPlan.diversifiedRecommendations[0]
    const entry = prescriptionPlan.prescribedRecommendations.find(
      (item) => item.recommendation.category === diversified?.recommendation.category
    )
    const prescription = entry?.prescriptions[0] ?? null

    if (!diversified || !prescription) {
      throw new Error('Expected diversified recommendation and prescription')
    }

    const volumeReasons = buildVolumeReasons(
      prescription,
      diversified.prescriptionModifier
    )

    expect(volumeReasons.some((r) => r.type === 'volume')).toBe(true)
  })

  it('lists alternative scenarios when pool has alternates', () => {
    const { selectionPlan, prescriptionPlan } = buildPipeline('IMPROVE')

    const plan = buildCoachingExplainabilityPlan({
      intent: 'IMPROVE',
      selectionPlan,
      prescriptionPlan,
    })

    const withAlternatives = plan.explanations.find(
      (e) => e.alternativeScenarios.length > 0
    )

    if (withAlternatives) {
      expect(withAlternatives.alternativeReasoning).toBeDefined()
    }
  })
})
