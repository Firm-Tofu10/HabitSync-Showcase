import { describe, expect, it } from 'vitest'

import { buildAdaptiveWarmupPlan } from './adaptive-warmup'
import { buildWarmupProfileV2 } from './warmup-profile-v2'

describe('buildAdaptiveWarmupPlan', () => {
  it('recommends additional runs for cold categories', () => {
    const warmupProfile = buildWarmupProfileV2({
      practiceBlocks: [],
      categorySignals: [
        {
          scopeType: 'category',
          scopeId: 'tracking',
          scopeName: 'Tracking',
          metricId: 'score',
          metricName: 'Score',
          metricUnit: 'points',
          metricDirection: 'higher_better',
          sampleBlockCount: 5,
          averageWarmupSessions: 3,
          averageWarmupPercentage: 55,
          averagePeakPosition: 2,
          fatigueRate: 10,
          averagePostPeakDeclinePercent: null,
          averageVariance: null,
          averageStandardDeviation: null,
          averageScoreSpread: null,
          blockPeakForm: null,
          blockAverageForm: null,
          firstAttemptForm: null,
        },
      ],
    })

    const plan = buildAdaptiveWarmupPlan({
      warmupProfile,
      recommendations: [
        {
          category: 'tracking',
          priority: 1,
          recommendationScore: 80,
          recommendationType: 'recover',
          reason: 'Declining',
          reasons: ['Declining'],
          suggestedScenarios: ['Smooth Tracking'],
          supportingEvidence: [],
          weaknessScore: 70,
          severity: 'high',
        },
      ],
      priorityCategories: ['tracking'],
    })

    const tracking = plan.recommendations.find((item) => item.category === 'tracking')
    expect(tracking?.status).toBe('cold')
    expect(tracking?.additionalRunsRecommended).toBeGreaterThan(0)
    expect(tracking?.message).toContain('Tracking')
  })

  it('marks ready categories with zero additional runs', () => {
    const warmupProfile = buildWarmupProfileV2({
      practiceBlocks: [],
      categorySignals: [
        {
          scopeType: 'category',
          scopeId: 'clicking',
          scopeName: 'Clicking',
          metricId: 'score',
          metricName: 'Score',
          metricUnit: 'points',
          metricDirection: 'higher_better',
          sampleBlockCount: 5,
          averageWarmupSessions: 1,
          averageWarmupPercentage: 15,
          averagePeakPosition: 1,
          fatigueRate: 10,
          averagePostPeakDeclinePercent: null,
          averageVariance: null,
          averageStandardDeviation: null,
          averageScoreSpread: null,
          blockPeakForm: null,
          blockAverageForm: null,
          firstAttemptForm: null,
        },
      ],
    })

    const plan = buildAdaptiveWarmupPlan({
      warmupProfile,
      recommendations: [],
      priorityCategories: ['clicking'],
    })

    const clicking = plan.recommendations.find((item) => item.category === 'clicking')
    expect(clicking?.readyForGameplay).toBe(true)
    expect(clicking?.additionalRunsRecommended).toBe(0)
  })
})
