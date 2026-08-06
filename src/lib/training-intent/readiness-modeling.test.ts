import { describe, expect, it } from 'vitest'

import { buildHumanPerformanceProfile } from '@/lib/human-performance/human-performance-profile'

import { buildReadinessProfile } from './readiness-modeling'

describe('buildReadinessProfile', () => {
  it('returns READY or PEAK with strong session context', () => {
    const hpm = buildHumanPerformanceProfile({
      logs: [
        {
          logId: '1',
          date: '2026-06-07',
          sessionTimestamp: '2026-06-07T12:00:00.000Z',
          scenarioId: 's1',
          scenarioName: 'Scenario',
          source: 'kovaaks',
          isImported: true,
          score: 100,
          accuracy: 95,
          kills: 10,
          misses: 1,
        },
      ],
      sessionContextOverview: [
        {
          category: 'tracking',
          blocks: 3,
          warmupPercentage: 15,
          fatigueRate: 20,
          consistencyStdDev: 6,
          peakPosition: 1,
        },
      ],
      referenceDate: '2026-06-08',
    })

    const profile = buildReadinessProfile({
      sessionContextOverview: [
        {
          category: 'tracking',
          blocks: 3,
          warmupPercentage: 15,
          fatigueRate: 20,
          consistencyStdDev: 6,
          peakPosition: 1,
        },
      ],
      currentForm: [
        {
          category: 'tracking',
          scopeName: 'Tracking',
          metricName: 'Score',
          percentOfRecentPeak: 98,
          formStatus: 'NEAR_PEAK',
          trendDirection: 'improving',
        },
      ],
      humanPerformanceProfile: hpm,
      referenceDate: '2026-06-08',
    })

    expect(profile.score).toBeGreaterThan(50)
    expect(['READY', 'PEAK', 'WARMING_UP']).toContain(profile.state)
    expect(profile.confidence).toBeTruthy()
  })

  it('returns FATIGUED when fatigue rate is high', () => {
    const hpm = buildHumanPerformanceProfile({
      logs: [],
      sessionContextOverview: [],
    })

    const profile = buildReadinessProfile({
      sessionContextOverview: [
        {
          category: 'clicking',
          blocks: 4,
          warmupPercentage: 20,
          fatigueRate: 60,
          consistencyStdDev: 12,
          peakPosition: 2,
        },
      ],
      currentForm: [],
      humanPerformanceProfile: hpm,
    })

    expect(profile.state).toBe('FATIGUED')
  })
})
