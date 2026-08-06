import { describe, expect, it } from 'vitest'

import type { CoachingInsight } from './coaching-insights'
import { generateCoachNarratives } from './ai-coaching'
import type { EvaluationDashboard } from './evaluation-framework'
import type { PracticeRecommendation } from './practice-recommendations'

const baseInsight: CoachingInsight = {
  insightId: 'DECLINING_SKILL:tracking:1',
  insightType: 'DECLINING_SKILL',
  category: 'tracking',
  priority: 'high',
  severity: 'high',
  title: 'Performance Recovery Needed',
  summary: 'Tracking performance is currently below recent peak levels.',
  evidence: [
    { label: 'Current form gap', value: '-8.0% vs recent' },
    { label: 'Trend direction', value: 'declining' },
  ],
  recommendationIds: ['recommendation:tracking:1'],
  weaknessIds: ['weakness:tracking:1'],
  formStatus: 'BELOW_BASELINE',
  trendDirection: 'declining',
  score: 90,
  generatedAt: '2026-06-02',
}

const baseRecommendation: PracticeRecommendation = {
  category: 'tracking',
  priority: 1,
  recommendationScore: 80,
  recommendationType: 'recover',
  reason: 'Tracking category trend is declining.',
  reasons: ['Declining trend'],
  suggestedScenarios: ['Smooth Tracking', 'Air Dodge'],
  supportingEvidence: [{ label: 'Weakness score', value: '80' }],
  weaknessScore: 80,
  severity: 'high',
}

const baseEvaluation: EvaluationDashboard = {
  version: 1,
  generatedAt: '2026-06-02',
  results: [],
  recommendationOutcomes: [
    {
      recommendationId: 'recommendation:tracking:1',
      category: 'tracking',
      followThrough: {
        category: 'tracking',
        recommendedAt: '2026-05-19',
        firstFollowThroughAt: '2026-05-21',
        followThroughDetected: true,
        followThroughCredit: 'full',
      },
      currentFormImprovementPercent: 4.5,
      success: true,
    },
  ],
  weaknessResolutions: [
    {
      category: 'tracking',
      weaknessDetectedAt: '2026-05-15',
      weaknessResolvedAt: null,
      resolutionDurationDays: null,
      resolved: false,
    },
  ],
  insightOutcomes: [
    {
      insightId: 'DECLINING_SKILL:tracking:1',
      insightType: 'DECLINING_SKILL',
      category: 'tracking',
      improvementPercent: 4.5,
      successful: true,
    },
  ],
  insightAccuracySnapshots: [
    {
      insightType: 'DECLINING_SKILL',
      sampleCount: 1,
      successRate: 100,
      averageImprovementPercent: 4.5,
    },
  ],
  coachingEffectiveness: {
    score: 78,
    followThroughRate: 100,
    weaknessResolutionRate: 0,
    averageImprovementPercent: 4.5,
    formula: 'x',
  },
  recommendationsFollowed: 1,
  recommendationsTotal: 1,
  partialRecommendationsFollowed: 0,
  weaknessesResolved: 0,
  weaknessesTotal: 1,
  averageImprovementPercent: 4.5,
  weaknessLifecycleRecords: [],
  categoryImprovementCredits: [],
}

describe('generateCoachNarratives', () => {
  it('creates declining skill narrative', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.title).toContain('Recovery')
    expect(narratives[0]?.category).toBe('tracking')
  })

  it('creates recovering narrative from recovering insight', () => {
    const recoveringInsight: CoachingInsight = {
      ...baseInsight,
      insightId: 'RECOVERING_SKILL:tracking:1',
      insightType: 'RECOVERING_SKILL',
      title: 'Recovery In Progress',
      summary: 'Form is improving but below recent peak.',
      trendDirection: 'improving',
      formStatus: 'RECOVERING',
    }
    const narratives = generateCoachNarratives({
      insights: [recoveringInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.summary).toContain('improving')
  })

  it('creates near peak narrative', () => {
    const nearPeakInsight: CoachingInsight = {
      ...baseInsight,
      insightId: 'NEAR_PEAK_SKILL:clicking:1',
      insightType: 'NEAR_PEAK_SKILL',
      category: 'clicking',
      title: 'Near Recent Peak',
      summary: 'Current form is close to recent best.',
      formStatus: 'NEAR_PEAK',
      trendDirection: 'stable',
    }
    const narratives = generateCoachNarratives({
      insights: [nearPeakInsight],
      recommendations: [{ ...baseRecommendation, category: 'clicking' }],
      evaluationDashboard: {
        ...baseEvaluation,
        recommendationOutcomes: [],
        insightOutcomes: [],
      },
    })
    expect(narratives[0]?.title).toContain('Near')
  })

  it('calculates low confidence with limited evidence', () => {
    const lowEvidenceInsight: CoachingInsight = {
      ...baseInsight,
      evidence: [],
      trendDirection: null,
      recommendationIds: [],
    }
    const narratives = generateCoachNarratives({
      insights: [lowEvidenceInsight],
      recommendations: [],
      evaluationDashboard: {
        ...baseEvaluation,
        insightOutcomes: [],
      },
    })
    expect(narratives[0]?.confidence).toBe('LOW')
  })

  it('includes recommendation summary when available', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.recommendationSummary).toContain('Smooth Tracking')
  })

  it('includes supporting evidence from insight', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.supportingEvidence.length).toBeGreaterThan(0)
  })

  it('avoids unsupported causation claims', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    const text = `${narratives[0]?.summary} ${narratives[0]?.explanation}`.toLowerCase()
    expect(text.includes('because of this recommendation')).toBe(false)
    expect(text.includes('caused by')).toBe(false)
  })

  it('supports confidence calculation with strong signals', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.confidence).toBe('HIGH')
  })

  it('integrates evaluation language into explanation', () => {
    const narratives = generateCoachNarratives({
      insights: [baseInsight],
      recommendations: [baseRecommendation],
      evaluationDashboard: baseEvaluation,
    })
    expect(narratives[0]?.explanation).toContain('after recommendations were issued')
  })
})
