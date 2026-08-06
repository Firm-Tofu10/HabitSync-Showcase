import { describe, expect, it } from 'vitest'

import {
  buildCoachingInsightEvaluationSeeds,
  generateCoachingInsights,
} from './coaching-insights'
import type { PerformanceRecord } from './current-form'
import type { PracticeRecommendation } from './practice-recommendations'
import type { SessionContextSignal } from './session-context'
import type { WeaknessFinding } from './weakness-findings'
import type { CategoryHealthSnapshot } from './weakness-detection'

const baseWeakness: WeaknessFinding = {
  category: 'tracking',
  score: 80,
  severity: 'high',
  priority: 1,
  types: ['declining', 'multi_factor'],
  reasons: ['Declining trend'],
  evidence: [{ label: 'Trend direction', value: 'declining' }],
  lastPlayed: '2026-05-20',
  daysSinceLastPlayed: 12,
  sessionCount: 5,
  scenarioCount: 2,
  recommendationContext: {
    primaryTrendDirection: 'declining',
    scoreTrendDirection: 'declining',
  },
}

const baseRecommendation: PracticeRecommendation = {
  category: 'tracking',
  priority: 1,
  recommendationScore: 90,
  recommendationType: 'recover',
  reason: 'Tracking category trend is declining.',
  reasons: ['Declining trend'],
  suggestedScenarios: ['Smoothbot Tracking'],
  supportingEvidence: [{ label: 'Weakness score', value: '80' }],
  weaknessScore: 80,
  severity: 'high',
}

const basePerformance: PerformanceRecord = {
  scopeType: 'category',
  scopeId: 'tracking',
  scopeName: 'tracking',
  metricId: 'score',
  metricName: 'Score',
  unit: 'points',
  direction: 'higher_better',
  careerBest: 100,
  recentBest: 96,
  currentForm: 92,
  trendDirection: 'declining',
  lastUpdated: '2026-05-29',
  gapVsCareerPercent: -8,
  gapVsRecentPercent: -4.1,
  formStatus: 'BELOW_BASELINE',
}

const baseSessionSignal: SessionContextSignal = {
  scopeType: 'category',
  scopeId: 'tracking',
  scopeName: 'tracking',
  metricId: 'score',
  metricName: 'Score',
  metricUnit: 'points',
  metricDirection: 'higher_better',
  sampleBlockCount: 6,
  averageWarmupSessions: 2,
  averageWarmupPercentage: 55,
  averagePeakPosition: 3,
  fatigueRate: 60,
  averagePostPeakDeclinePercent: -6,
  averageVariance: 40,
  averageStandardDeviation: 20,
  averageScoreSpread: 18,
  blockPeakForm: 100,
  blockAverageForm: 92,
  firstAttemptForm: 88,
}

const baseSnapshot: CategoryHealthSnapshot = {
  category: 'tracking',
  flags: ['declining', 'neglected'],
  sessionSampleCount: 5,
  scenarioCount: 2,
  lastSessionDate: '2026-05-20',
  primaryTrendDirection: 'declining',
}

describe('generateCoachingInsights', () => {
  it('creates declining skill insight', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
      categoryHealthSnapshots: [baseSnapshot],
      referenceDate: '2026-06-01',
    })
    expect(insights.some((i) => i.insightType === 'DECLINING_SKILL')).toBe(true)
  })

  it('creates neglected skill insight', () => {
    const weakness: WeaknessFinding = {
      ...baseWeakness,
      types: ['neglected'],
      severity: 'medium',
    }
    const insights = generateCoachingInsights({
      weaknessFindings: [weakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'NEGLECTED_SKILL')).toBe(true)
  })

  it('creates recovering insight when form status is recovering', () => {
    const performance: PerformanceRecord = {
      ...basePerformance,
      formStatus: 'RECOVERING',
      trendDirection: 'improving',
    }
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [performance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'RECOVERING_SKILL')).toBe(true)
  })

  it('creates near peak insight when form status is near peak', () => {
    const performance: PerformanceRecord = {
      ...basePerformance,
      formStatus: 'NEAR_PEAK',
      trendDirection: 'stable',
    }
    const insights = generateCoachingInsights({
      weaknessFindings: [],
      recommendations: [],
      categoryPerformanceRecords: [performance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'NEAR_PEAK_SKILL')).toBe(true)
  })

  it('creates fatigue increasing insight when fatigue rate is high', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [],
      recommendations: [],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'FATIGUE_INCREASING')).toBe(true)
  })

  it('creates warm-up declining insight when warm-up percentage is high', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [],
      recommendations: [],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'WARMUP_DECLINING')).toBe(true)
  })

  it('creates warm-up improving insight when warm-up percentage is low', () => {
    const sessionSignal: SessionContextSignal = {
      ...baseSessionSignal,
      averageWarmupPercentage: 15,
      averageStandardDeviation: 4,
      fatigueRate: 10,
    }
    const insights = generateCoachingInsights({
      weaknessFindings: [],
      recommendations: [],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [sessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'WARMUP_IMPROVING')).toBe(true)
  })

  it('creates multi-factor insight when multiple high-risk triggers align', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights.some((i) => i.insightType === 'MULTI_FACTOR_PRIORITY')).toBe(true)
  })

  it('ranks insights by score descending', () => {
    const trackingInsight = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })[0]

    const clickingWeakness: WeaknessFinding = {
      ...baseWeakness,
      category: 'clicking',
      score: 20,
      severity: 'low',
      priority: 2,
      types: ['low_volume'],
    }
    const clickingPerformance: PerformanceRecord = {
      ...basePerformance,
      scopeId: 'clicking',
      scopeName: 'clicking',
      formStatus: 'NEAR_PEAK',
      trendDirection: 'stable',
    }
    const clickingSignal: SessionContextSignal = {
      ...baseSessionSignal,
      scopeId: 'clicking',
      scopeName: 'clicking',
      fatigueRate: 5,
      averageWarmupPercentage: 20,
      averageStandardDeviation: 5,
    }
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness, clickingWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance, clickingPerformance],
      categorySessionContextSignals: [baseSessionSignal, clickingSignal],
    })
    expect(insights[0]?.score).toBeGreaterThanOrEqual(insights[1]?.score ?? 0)
    expect(insights[0]?.category).toBe(trackingInsight?.category)
  })

  it('includes explainability evidence and references', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    expect(insights[0]?.evidence.length).toBeGreaterThan(0)
    expect(insights[0]?.recommendationIds.length).toBeGreaterThan(0)
    expect(insights[0]?.weaknessIds.length).toBeGreaterThan(0)
  })
})

describe('buildCoachingInsightEvaluationSeeds', () => {
  it('maps insights to evaluation-ready records', () => {
    const insights = generateCoachingInsights({
      weaknessFindings: [baseWeakness],
      recommendations: [baseRecommendation],
      categoryPerformanceRecords: [basePerformance],
      categorySessionContextSignals: [baseSessionSignal],
    })
    const seeds = buildCoachingInsightEvaluationSeeds(insights)
    expect(seeds[0]?.insightId).toBe(insights[0]?.insightId)
    expect(seeds[0]?.category).toBe(insights[0]?.category)
  })
})
