import { describe, expect, it } from 'vitest'

import type { CoachingInsight } from '@/lib/analytics/coaching-insights'

import { buildHumanPerformanceProfile } from './human-performance-profile'
import { generatePerformanceAttributions } from './performance-attribution'
import type { DailyContextEntry } from './daily-context'

function decliningInsight(): CoachingInsight {
  return {
    insightId: 'insight:tracking:1',
    insightType: 'DECLINING_SKILL',
    category: 'tracking',
    priority: 'high',
    severity: 'high',
    title: 'Performance Recovery Needed',
    summary: 'Tracking trend is declining.',
    evidence: [],
    recommendationIds: [],
    weaknessIds: [],
    formStatus: 'BELOW_BASELINE',
    trendDirection: 'declining',
    score: 80,
    generatedAt: '2026-06-06',
  }
}

describe('generatePerformanceAttributions', () => {
  it('produces probabilistic factors for declining insights', () => {
    const logs = Array.from({ length: 3 }, (_, index) => ({
      logId: `log-${index}`,
      date: `2026-06-0${index + 1}`,
      sessionTimestamp: `2026-06-0${index + 1}T12:00:00.000Z`,
      scenarioId: 's1',
      scenarioName: 'Smooth Tracking',
      source: 'kovaaks',
      isImported: true,
      score: 80,
      accuracy: 70,
      kills: 5,
      misses: 3,
    }))

    const profile = buildHumanPerformanceProfile({
      logs,
      sessionContextOverview: [
        {
          category: 'tracking',
          blocks: 2,
          warmupPercentage: 40,
          fatigueRate: 50,
          consistencyStdDev: 20,
          peakPosition: 2,
        },
      ],
      referenceDate: '2026-06-06',
    })

    const attributions = generatePerformanceAttributions({
      insights: [decliningInsight()],
      profile,
      sessionContextOverview: [
        {
          category: 'tracking',
          blocks: 2,
          warmupPercentage: 40,
          fatigueRate: 50,
          consistencyStdDev: 20,
          peakPosition: 2,
        },
      ],
      logs,
      referenceDate: '2026-06-06',
    })

    expect(attributions).toHaveLength(1)
    expect(attributions[0]?.factors.length).toBeGreaterThan(0)
    expect(attributions[0]?.disclaimer).toContain('not confirmed causes')
    expect(attributions[0]?.summary).toContain('Possible contributing factors')
  })

  it('uses daily context for distracted session attribution', () => {
    const context: DailyContextEntry[] = [
      {
        date: '2026-06-05',
        habitId: 'habit-1',
        sleepQuality: null,
        focusLevel: 'distracted',
        energyLevel: null,
        gymToday: null,
        updatedAt: '2026-06-05',
      },
    ]

    const logs = [
      {
        logId: 'log-1',
        date: '2026-06-05',
        sessionTimestamp: '2026-06-05T12:00:00.000Z',
        scenarioId: 's1',
        scenarioName: 'Smooth Tracking',
        source: 'kovaaks',
        isImported: true,
        score: 80,
        accuracy: 70,
        kills: 5,
        misses: 3,
      },
    ]

    const profile = buildHumanPerformanceProfile({
      logs,
      sessionContextOverview: [],
      dailyContextEntries: context,
      referenceDate: '2026-06-06',
    })

    const attributions = generatePerformanceAttributions({
      insights: [decliningInsight()],
      profile,
      sessionContextOverview: [],
      dailyContextEntries: context,
      logs,
    })

    const labels = attributions[0]?.factors.map((factor) => factor.factorId) ?? []
    expect(labels).toContain('distracted_sessions')
  })
})
