import { describe, expect, it } from 'vitest'

import { COACHING_ENGINE_VERSION, type CoachingResult } from '@/lib/coaching/types'
import { READINESS_ENGINE_VERSION, type ReadinessResult } from '@/lib/readiness'
import type { ReadinessProfile } from '@/lib/training-intent/types'

import {
  presentHabitReadinessProfile,
  presentIntentPlanFromCoaching,
} from './overview-presentation'

describe('presentHabitReadinessProfile', () => {
  const readiness: ReadinessResult = {
    habitId: 'habit-1',
    archetypeId: 'aim_training',
    referenceDate: '2026-07-30',
    readinessScore: 72,
    readinessState: 'READY',
    confidence: 88,
    inputsSummary: {
      intent: 'WARMUP',
      dominantFormStatus: null,
      attendanceRate30d: 0.8,
      healthState: 'STABLE',
      sessionContextSampleCount: 3,
    },
    evidence: {
      evaluatedAt: '2026-07-30',
      components: [
        {
          id: 'training_intent',
          labelKey: 'readiness.evidence.training_intent',
          rawValue: 'WARMUP',
          explanation: 'Training intent WARMUP adjusts preparedness thresholds.',
        },
      ],
      inputsSummary: {},
    },
    engineVersion: READINESS_ENGINE_VERSION,
  }

  it('maps engine score/state without recalculation', () => {
    const profile = presentHabitReadinessProfile(readiness)
    expect(profile.score).toBe(72)
    expect(profile.state).toBe('READY')
    expect(profile.confidence).toBe('high')
    expect(profile.referenceDate).toBe('2026-07-30')
    expect(profile.evidence[0]).toBe('Training intent: WARMUP')
  })

  it('formats evidence as Label: value for readiness chips', () => {
    const withExplainability: ReadinessResult = {
      ...readiness,
      evidence: {
        ...readiness.evidence,
        components: [
          {
            id: 'long_term_consistency',
            labelKey: 'readiness.evidence.long_term_consistency',
            rawValue: 64,
            explanation: 'Long-term consistency score 64.',
          },
          {
            id: 'health_state',
            labelKey: 'readiness.evidence.health_state',
            rawValue: 'STABLE',
            explanation: 'Health state STABLE with stability 0.8.',
          },
          {
            id: 'dominant_form',
            labelKey: 'readiness.evidence.dominant_form',
            rawValue: 'NEAR_PEAK',
            explanation: 'Dominant form status NEAR_PEAK.',
          },
          {
            id: 'readiness_score',
            labelKey: 'readiness.evidence.readiness_score',
            rawValue: 72,
            explanation: 'Composed readiness score 72 → READY.',
          },
        ],
      },
    }

    const profile = presentHabitReadinessProfile(withExplainability)
    expect(profile.evidence).toEqual([
      'Long-term consistency: 64',
      'Health state: STABLE',
      'Dominant form state: NEAR PEAK',
    ])
  })
})

describe('presentIntentPlanFromCoaching', () => {
  const readiness: ReadinessProfile = {
    state: 'READY',
    score: 70,
    confidence: 'high',
    evidence: [],
    referenceDate: '2026-07-30',
  }

  const coaching = {
    habitId: 'habit-1',
    archetypeId: 'aim_training',
    referenceDate: '2026-07-30',
    prescription: {
      prescribedRecommendations: [
        {
          recommendation: {
            category: 'clicking',
            priority: 1,
            recommendationScore: 80,
            recommendationType: 'recover',
            reason: 'Warm-up activation',
            reasons: ['Warm-up'],
            suggestedScenarios: ['Tile Frenzy'],
            supportingEvidence: [],
            weaknessScore: 40,
            severity: 'medium',
          },
          prescriptions: [
            {
              scenario: 'Tile Frenzy',
              category: 'clicking',
              fatigueCost: 'LOW',
              suggestedRunsMin: 2,
              suggestedRunsMax: 3,
              rationale: 'Warm-up',
            },
          ],
        },
      ],
      sessionSequence: [],
    },
    prioritizedFindings: [],
    dailySummary: {
      date: '2026-07-30',
      todaysWins: [],
      todaysConcerns: [],
      recommendedFocus: 'clicking — Tile Frenzy',
      primarySummary: 'Recommended focus: clicking — Tile Frenzy.',
      notableImprovements: [],
      notableRegressions: [],
    },
    explainability: {
      intent: 'WARMUP',
      explanations: [],
      headlineReasons: [],
    },
    insights: [],
    narratives: [],
    confidence: 80,
    evidence: {
      evaluatedAt: '2026-07-30',
      components: [],
      inputsSummary: {},
    },
    engineVersion: COACHING_ENGINE_VERSION,
  } as CoachingResult

  it('maps prescription actions without re-planning recommendations', () => {
    const plan = presentIntentPlanFromCoaching({
      coaching,
      intent: 'WARMUP',
      readiness,
    })
    expect(plan.recommendedAction).toBe('clicking — Tile Frenzy')
    expect(plan.estimatedVolume).toBe('minimal')
    expect(plan.actions).toHaveLength(1)
    expect(plan.actions[0]?.description).toMatch(/Tile Frenzy/)
    expect(plan.actions[0]?.description).toMatch(/2/)
  })
})
