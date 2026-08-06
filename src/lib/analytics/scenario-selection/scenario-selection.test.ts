import { describe, expect, it } from 'vitest'

import type { PracticeRecommendation } from '../practice-recommendations'
import { translateRecommendationsForIntent } from '../recommendation-translation'
import { buildCoachingPrescriptionPlan } from '../coaching-prescription'
import { applyScenarioSelection } from './apply-scenario-selection'
import { buildScenarioPool } from './build-scenario-pool'
import { selectScenarioFromPool } from './select-from-pool'
import type { LogDisplayRecord } from '../types'

function recommendation(
  category: PracticeRecommendation['category'],
  scenarios: string[]
): PracticeRecommendation {
  return {
    category,
    priority: 1,
    recommendationScore: 50,
    recommendationType: 'recover',
    reason: 'Test',
    reasons: ['Test'],
    suggestedScenarios: scenarios,
    supportingEvidence: [],
    weaknessScore: 40,
    severity: 'medium',
  }
}

describe('buildScenarioPool', () => {
  it('merges catalog and recommendation scenarios for movement', () => {
    const pool = buildScenarioPool('movement', ['fuglaaXYShortstrafes'])

    expect(pool.poolId).toBe('movement-pool')
    expect(pool.entries.some((e) => e.scenarioName === 'fuglaaXYShortstrafes')).toBe(
      true
    )
    expect(pool.entries.length).toBeGreaterThanOrEqual(1)
  })

  it('includes tracking pool with multiple primary scenarios from catalog', () => {
    const pool = buildScenarioPool('tracking', [])

    const primaryNames = pool.entries
      .filter((e) => e.tier === 'primary')
      .map((e) => e.scenarioName)

    expect(primaryNames).toContain('Smooth Tracking')
    expect(primaryNames).toContain('Smooth Vertical Tracking')
  })
})

describe('selectScenarioFromPool', () => {
  it('selects deterministically from rotation index', () => {
    const pool = buildScenarioPool('tracking', ['Smooth Tracking'])

    const first = selectScenarioFromPool({
      pool,
      intent: 'IMPROVE',
      logs: [],
    })

    const second = selectScenarioFromPool({
      pool,
      intent: 'IMPROVE',
      logs: [
        {
          id: '1',
          date: '2026-06-01',
          scenarioName: 'Smooth Tracking',
          accuracy: 90,
          score: 1000,
          kills: 10,
        } as LogDisplayRecord,
      ],
    })

    expect(first.selectedScenario).toBeDefined()
    expect(first.selectionReason).toContain('Deterministic rotation')
    // With one prior tracking session, rotation index may change if pool > 1
    if (pool.entries.filter((e) => ['primary', 'secondary', 'advanced'].includes(e.tier)).length > 1) {
      expect(second.selectedScenario).toBeDefined()
    }
  })

  it('avoids immediate repeat when alternatives exist', () => {
    const pool = buildScenarioPool('tracking', [])

    const logs: LogDisplayRecord[] = [
      {
        id: '1',
        date: '2026-06-20',
        scenarioName: 'Smooth Tracking',
        accuracy: 90,
        score: 1000,
        kills: 10,
      } as LogDisplayRecord,
    ]

    const selection = selectScenarioFromPool({
      pool,
      intent: 'IMPROVE',
      logs,
    })

    if (pool.entries.length > 1) {
      expect(selection.selectedScenario).not.toBe('Smooth Tracking')
    }
  })
})

describe('applyScenarioSelection', () => {
  it('resolves one scenario per recommendation from pool', () => {
    const translationPlan = translateRecommendationsForIntent({
      intent: 'IMPROVE',
      recommendations: [
        recommendation('movement', ['fuglaaXYShortstrafes']),
        recommendation('tracking', ['Smooth Vertical Tracking']),
      ],
    })

    const plan = applyScenarioSelection({
      translationPlan,
      logs: [],
    })

    expect(plan.selectionStrategyId).toBe('deterministic-tier-rotation')
    expect(plan.diversifiedRecommendations).toHaveLength(2)
    expect(plan.recommendations[0]?.suggestedScenarios).toHaveLength(1)
    expect(plan.diversifiedRecommendations[0]?.pool.entries.length).toBeGreaterThan(0)
    expect(plan.diversifiedRecommendations[0]?.selection.alternatives.length).toBeGreaterThanOrEqual(0)
  })

  it('integrates with prescription builder', () => {
    const translationPlan = translateRecommendationsForIntent({
      intent: 'MAINTAIN',
      recommendations: [
        recommendation('movement', ['fuglaaXYShortstrafes']),
        recommendation('tracking', ['Smooth Tracking']),
        recommendation('clicking', ['Tile Frenzy Mini']),
      ],
    })

    const selectionPlan = applyScenarioSelection({
      translationPlan,
      logs: [],
    })

    const prescriptionPlan = buildCoachingPrescriptionPlan(selectionPlan)

    expect(prescriptionPlan.selection?.strategyId).toBe('deterministic-tier-rotation')
    expect(prescriptionPlan.prescribedRecommendations.length).toBeLessThanOrEqual(2)
    expect(
      prescriptionPlan.prescribedRecommendations[0]?.prescriptions[0]?.scenario
    ).toBeDefined()
  })
})
