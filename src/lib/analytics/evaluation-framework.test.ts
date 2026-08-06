import { describe, expect, it } from 'vitest'

import type { CoachingInsight } from './coaching-insights'
import { evaluateCoaching } from './evaluation-framework'
import type { PracticeRecommendation } from './practice-recommendations'
import type { CategoryTrendSummary, LogDisplayRecord } from './types'
import type { WeaknessFinding } from './weakness-findings'

function log(
  id: string,
  date: string,
  scenarioId: string,
  scenarioName: string
): LogDisplayRecord {
  return {
    logId: id,
    date,
    sessionTimestamp: `${date}T10:00:00.000Z`,
    scenarioId,
    scenarioName,
    source: 'kovaaks',
    isImported: true,
    score: 100,
    accuracy: null,
    kills: null,
    misses: null,
  }
}

const trackingRecommendation: PracticeRecommendation = {
  category: 'tracking',
  priority: 1,
  recommendationScore: 80,
  recommendationType: 'recover',
  reason: 'Tracking needs recovery.',
  reasons: ['Declining trend'],
  suggestedScenarios: ['Smoothbot Tracking'],
  supportingEvidence: [{ label: 'Trend', value: 'declining' }],
  weaknessScore: 70,
  severity: 'high',
}

const trackingWeakness: WeaknessFinding = {
  category: 'tracking',
  score: 80,
  severity: 'high',
  priority: 1,
  types: ['declining', 'neglected'],
  reasons: ['Declining trend'],
  evidence: [{ label: 'Trend direction', value: 'declining' }],
  lastPlayed: '2026-05-20',
  daysSinceLastPlayed: 12,
  sessionCount: 8,
  scenarioCount: 2,
  recommendationContext: {
    primaryTrendDirection: 'declining',
    scoreTrendDirection: 'declining',
  },
}

const trackingInsight: CoachingInsight = {
  insightId: 'DECLINING_SKILL:tracking:1',
  insightType: 'DECLINING_SKILL',
  category: 'tracking',
  priority: 'high',
  severity: 'high',
  title: 'Performance Recovery Needed',
  summary: 'Trend is declining.',
  evidence: [{ label: 'Trend', value: 'declining' }],
  recommendationIds: ['recommendation:tracking:1'],
  weaknessIds: ['weakness:tracking:1'],
  formStatus: 'BELOW_BASELINE',
  trendDirection: 'declining',
  score: 95,
  generatedAt: '2026-06-01',
}

const trackingTrend: CategoryTrendSummary = {
  category: 'tracking',
  metricId: 'score',
  metricName: 'Score',
  unit: 'points',
  direction: 'higher_better',
  latestValue: 97,
  lastFiveAverage: 97,
  previousFiveAverage: 92,
  absoluteChange: 5,
  percentChange: 5.4,
  trendDirection: 'improving',
  sessionSampleCount: 10,
  lastSessionDate: '2026-06-01',
  scenarioCount: 2,
}

describe('evaluateCoaching', () => {
  it('detects recommendation follow-through when category practiced', () => {
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-05-30', 'scenario-t', 'Smoothbot Tracking')],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })

    expect(dashboard.recommendationOutcomes[0]?.followThrough.followThroughDetected).toBe(
      true
    )
  })

  it('does not flag false positive follow-through for different category', () => {
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-05-30', 'scenario-c', 'Tile Frenzy Mini')],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.recommendationOutcomes[0]?.followThrough.followThroughDetected).toBe(
      false
    )
  })

  it('measures weakness resolution when trend is stable or improving', () => {
    const dashboard = evaluateCoaching({
      logs: [],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.weaknessResolutions[0]?.resolved).toBe(true)
  })

  it('computes current form improvement from previous vs current trend windows', () => {
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-05-30', 'scenario-t', 'Smoothbot Tracking')],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.averageImprovementPercent).toBeGreaterThan(0)
  })

  it('produces coaching effectiveness score in 0-100 range', () => {
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-05-30', 'scenario-t', 'Smoothbot Tracking')],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.coachingEffectiveness.score).toBeGreaterThanOrEqual(0)
    expect(dashboard.coachingEffectiveness.score).toBeLessThanOrEqual(100)
  })

  it('tracks insight accuracy by insight type', () => {
    const dashboard = evaluateCoaching({
      logs: [],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.insightAccuracySnapshots[0]?.insightType).toBe('DECLINING_SKILL')
    expect(dashboard.insightAccuracySnapshots[0]?.sampleCount).toBe(1)
  })

  it('handles no follow-up sessions edge case', () => {
    const dashboard = evaluateCoaching({
      logs: [],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.recommendationsFollowed).toBe(0)
  })

  it('supports multiple recommendations and overlapping weaknesses', () => {
    const clickingRecommendation: PracticeRecommendation = {
      ...trackingRecommendation,
      category: 'clicking',
      priority: 2,
      recommendationType: 'revisit',
      reason: 'Clicking needs revisiting.',
    }
    const clickingWeakness: WeaknessFinding = {
      ...trackingWeakness,
      category: 'clicking',
      priority: 2,
      severity: 'medium',
      types: ['neglected'],
    }
    const clickingInsight: CoachingInsight = {
      ...trackingInsight,
      insightId: 'NEGLECTED_SKILL:clicking:1',
      insightType: 'NEGLECTED_SKILL',
      category: 'clicking',
      priority: 'medium',
    }
    const clickingTrend: CategoryTrendSummary = {
      ...trackingTrend,
      category: 'clicking',
      trendDirection: 'stable',
      lastFiveAverage: 100,
      previousFiveAverage: 100,
      percentChange: 0,
    }
    const dashboard = evaluateCoaching({
      logs: [
        log('a', '2026-05-30', 'scenario-t', 'Smoothbot Tracking'),
        log('b', '2026-05-30', 'scenario-c', 'Tile Frenzy Mini'),
      ],
      recommendations: [trackingRecommendation, clickingRecommendation],
      weaknesses: [trackingWeakness, clickingWeakness],
      coachingInsights: [trackingInsight, clickingInsight],
      categoryTrendSummaries: [trackingTrend, clickingTrend],
      referenceDate: '2026-06-01',
    })
    expect(dashboard.recommendationsTotal).toBe(2)
    expect(dashboard.weaknessesTotal).toBe(2)
    expect(dashboard.insightOutcomes).toHaveLength(2)
  })

  it('awards lifecycle resolution credit in evaluation v2', () => {
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-06-08', 'scenario-t', 'Ground Tracking')],
      recommendations: [trackingRecommendation],
      weaknesses: [],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [trackingTrend],
      coachingTrendSummaries: [trackingTrend],
      weaknessLifecycle: [
        {
          category: 'tracking',
          state: 'resolved',
          stateSince: '2026-06-08',
          resolvedAt: '2026-06-08',
          evidence: ['Coaching trend: improving'],
          activeWeaknessScore: null,
        },
      ],
      referenceDate: '2026-06-08',
    })

    expect(dashboard.version).toBe(2)
    expect(dashboard.weaknessesResolved).toBeGreaterThan(0)
    expect(dashboard.coachingEffectiveness.weaknessResolutionRate).toBeGreaterThan(0)
  })

  it('awards partial follow-through credit when category practiced without improvement', () => {
    const decliningTrend: CategoryTrendSummary = {
      ...trackingTrend,
      trendDirection: 'declining',
      percentChange: -10,
      lastFiveAverage: 90,
      previousFiveAverage: 100,
    }
    const dashboard = evaluateCoaching({
      logs: [log('a', '2026-06-08', 'scenario-t', 'Smoothbot Tracking')],
      recommendations: [trackingRecommendation],
      weaknesses: [trackingWeakness],
      coachingInsights: [trackingInsight],
      categoryTrendSummaries: [decliningTrend],
      coachingTrendSummaries: [decliningTrend],
      weaknessLifecycle: [],
      referenceDate: '2026-06-08',
    })

    expect(dashboard.partialRecommendationsFollowed).toBe(1)
    expect(dashboard.recommendationsFollowed).toBe(0)
  })
})
