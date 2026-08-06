import { describe, expect, it } from 'vitest'

import { buildIntentCoachingGuidance } from './coaching-intent-augmentation'
import { buildIntentPlan } from './intent-planning'

describe('intent coaching augmentation', () => {
  it('prioritizes readiness focus for WARMUP intent', () => {
    const plan = buildIntentPlan({
      intent: 'WARMUP',
      readiness: {
        state: 'COLD',
        score: 40,
        confidence: 'medium',
        evidence: [],
        referenceDate: '2026-06-08',
      },
      recommendations: [],
      weaknesses: [],
      insights: [],
    })

    const guidance = buildIntentCoachingGuidance({
      intent: 'WARMUP',
      plan,
      readiness: {
        state: 'COLD',
        score: 40,
        confidence: 'medium',
        evidence: [],
        referenceDate: '2026-06-08',
      },
      insights: [],
      recommendations: [],
    })

    expect(guidance.priorityFocus).toContain('Readiness')
  })
})
