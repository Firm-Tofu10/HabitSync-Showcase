import { describe, expect, it } from 'vitest'

import type { CoachingInsight } from './coaching-insights'
import { generateDailyCoachingSummary } from './daily-coaching-summary'

describe('generateDailyCoachingSummary', () => {
  it('builds a primary summary with wins and recommended focus', () => {
    const summary = generateDailyCoachingSummary({
      coachingInsights: [],
      recommendations: [
        {
          category: 'movement',
          priority: 1,
          recommendationScore: 90,
          recommendationType: 'multi_factor',
          reason: 'Movement needs attention.',
          reasons: ['Declining trend'],
          suggestedScenarios: ['fuglaaXYShortstrafes'],
          supportingEvidence: [],
          weaknessScore: 80,
          severity: 'high',
        },
      ],
      currentForm: [],
      sessionContext: [],
      evaluation: {
        version: 2,
        generatedAt: '2026-06-08',
        results: [],
        recommendationOutcomes: [],
        weaknessResolutions: [],
        insightOutcomes: [],
        insightAccuracySnapshots: [],
        coachingEffectiveness: {
          score: 20,
          followThroughRate: 0,
          weaknessResolutionRate: 50,
          averageImprovementPercent: 5,
          formula: 'v2',
        },
        recommendationsFollowed: 0,
        recommendationsTotal: 1,
        partialRecommendationsFollowed: 0,
        weaknessesResolved: 1,
        weaknessesTotal: 2,
        averageImprovementPercent: 5,
        weaknessLifecycleRecords: [],
        categoryImprovementCredits: [],
      },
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
      stabilizedMetadata: [],
      graceStatuses: [],
      coachNarratives: [],
      categoryPerformanceRecords: [],
      referenceDate: '2026-06-08',
    })

    expect(summary.todaysWins.length).toBeGreaterThan(0)
    expect(summary.recommendedFocus).toContain('Movement')
    expect(summary.primarySummary.length).toBeGreaterThan(20)
  })
})
