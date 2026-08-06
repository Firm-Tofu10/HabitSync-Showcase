import { describe, expect, it } from 'vitest'

import { buildIntentPlan } from './intent-planning'
import type { ReadinessProfile } from './types'

const readiness: ReadinessProfile = {
  state: 'READY',
  score: 72,
  confidence: 'medium',
  evidence: [],
  referenceDate: '2026-06-08',
}

const baseRec = {
  priority: 1,
  recommendationScore: 80,
  recommendationType: 'recover' as const,
  reason: 'Declining trend',
  reasons: ['Declining trend'],
  suggestedScenarios: ['Smooth Tracking'],
  supportingEvidence: [],
  weaknessScore: 70,
  severity: 'high' as const,
}

describe('buildIntentPlan', () => {
  it('builds improve plan from existing recommendations', () => {
    const plan = buildIntentPlan({
      intent: 'IMPROVE',
      readiness,
      recommendations: [{ ...baseRec, category: 'tracking' }],
      weaknesses: [],
      insights: [],
    })

    expect(plan.intent).toBe('IMPROVE')
    expect(plan.focusCategories).toContain('tracking')
    expect(plan.estimatedVolume).toBe('moderate')
    expect(plan.actions.length).toBeGreaterThan(0)
  })

  it('builds maintain plan targeting neglected categories', () => {
    const plan = buildIntentPlan({
      intent: 'MAINTAIN',
      readiness,
      recommendations: [{ ...baseRec, category: 'movement' }],
      weaknesses: [
        {
          category: 'movement',
          score: 80,
          severity: 'high',
          priority: 1,
          types: ['neglected'],
          reasons: ['Not practiced'],
          evidence: [],
          lastPlayed: '2026-05-01',
          daysSinceLastPlayed: 30,
          sessionCount: 5,
          scenarioCount: 1,
          recommendationContext: {
            primaryTrendDirection: 'declining',
            scoreTrendDirection: 'declining',
          },
        },
      ],
      insights: [],
    })

    expect(plan.estimatedVolume).toBe('minimal')
    expect(plan.focusCategories).toContain('movement')
  })

  it('builds intensive plan with expanded volume', () => {
    const plan = buildIntentPlan({
      intent: 'INTENSIVE',
      readiness,
      recommendations: [
        { ...baseRec, category: 'switching' },
        { ...baseRec, category: 'tracking', priority: 2 },
      ],
      weaknesses: [],
      insights: [],
    })

    expect(plan.estimatedVolume).toBe('expanded')
    expect(plan.actions.length).toBeGreaterThanOrEqual(2)
  })
})
