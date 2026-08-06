import { describe, expect, it } from 'vitest'

import type { PracticeRecommendation } from '../practice-recommendations'
import {
  buildCoachingPrescriptionPlan,
  buildPrescriptionForScenario,
  formatSuggestedVolume,
  getScenarioFatigueCost,
  sequencePrescriptions,
} from './index'

function recommendation(
  category: PracticeRecommendation['category'],
  scenarios: string[]
): PracticeRecommendation {
  return {
    category,
    priority: 1,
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

describe('getScenarioFatigueCost', () => {
  it('returns static fatigue costs for known scenarios', () => {
    expect(getScenarioFatigueCost('Tile Frenzy Mini')).toBe('LOW')
    expect(getScenarioFatigueCost('fuglaaXYShortstrafes')).toBe('HIGH')
    expect(getScenarioFatigueCost('Target Switching 360')).toBe('MEDIUM')
    expect(getScenarioFatigueCost('Smooth Tracking')).toBe('HIGH')
    expect(getScenarioFatigueCost('Movement Clicking Bounce')).toBe('MEDIUM')
  })
})

describe('buildPrescriptionForScenario', () => {
  it('assigns movement volume caps for fuglaaXYShortstrafes', () => {
    const prescription = buildPrescriptionForScenario('fuglaaXYShortstrafes')

    expect(prescription.category).toBe('movement')
    expect(prescription.fatigueCost).toBe('HIGH')
    expect(prescription.suggestedRunsMin).toBe(2)
    expect(prescription.suggestedRunsMax).toBe(3)
  })

  it('assigns clicking volume for Tile Frenzy Mini', () => {
    const prescription = buildPrescriptionForScenario('Tile Frenzy Mini')

    expect(prescription.fatigueCost).toBe('LOW')
    expect(prescription.suggestedRunsMin).toBe(3)
    expect(prescription.suggestedRunsMax).toBe(5)
  })
})

describe('sequencePrescriptions', () => {
  it('does not place HIGH fatigue prescriptions back-to-back', () => {
    const movement = buildPrescriptionForScenario('fuglaaXYShortstrafes')
    const tracking = buildPrescriptionForScenario('Smooth Tracking')

    const ordered = sequencePrescriptions([movement, tracking])

    expect(ordered).toHaveLength(3)
    expect(ordered[0]?.fatigueCost).toBe('HIGH')
    expect(ordered[1]?.fatigueCost).not.toBe('HIGH')
    expect(ordered[2]?.fatigueCost).toBe('HIGH')
  })

  it('preserves order when no HIGH-HIGH conflict exists', () => {
    const clicking = buildPrescriptionForScenario('Tile Frenzy Mini')
    const switching = buildPrescriptionForScenario('Target Switching 360')

    expect(sequencePrescriptions([clicking, switching])).toEqual([
      clicking,
      switching,
    ])
  })
})

describe('buildCoachingPrescriptionPlan', () => {
  it('builds prescriptions from reconciled-style recommendations', () => {
    const plan = buildCoachingPrescriptionPlan([
      recommendation('movement', ['fuglaaXYShortstrafes']),
      recommendation('tracking', ['Smooth Tracking']),
    ])

    expect(plan.prescribedRecommendations).toHaveLength(2)
    expect(plan.prescribedRecommendations[0]?.prescriptions[0]?.scenario).toBe(
      'fuglaaXYShortstrafes'
    )
    expect(
      formatSuggestedVolume(plan.prescribedRecommendations[0]!.prescriptions[0]!)
    ).toBe('2–3 runs')
    expect(plan.sessionSequence.length).toBeGreaterThanOrEqual(2)
  })
})

describe('formatSuggestedVolume', () => {
  it('formats run ranges', () => {
    expect(formatSuggestedVolume({ suggestedRunsMin: 2, suggestedRunsMax: 3 })).toBe(
      '2–3 runs'
    )
    expect(formatSuggestedVolume({ suggestedRunsMin: 3, suggestedRunsMax: 3 })).toBe(
      '3 runs'
    )
  })
})
