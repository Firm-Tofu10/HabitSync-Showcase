import { describe, expect, it } from 'vitest'

import { buildHumanPerformanceProfile } from './human-performance-profile'

describe('buildHumanPerformanceProfile', () => {
  it('aggregates consistency, recovery, and session tendencies', () => {
    const profile = buildHumanPerformanceProfile({
      logs: [
        {
          logId: '1',
          date: '2026-06-04',
          sessionTimestamp: '2026-06-04T12:00:00.000Z',
          scenarioId: 's1',
          scenarioName: 'Scenario',
          source: 'kovaaks',
          isImported: true,
          score: 100,
          accuracy: 90,
          kills: 10,
          misses: 1,
        },
        {
          logId: '2',
          date: '2026-06-05',
          sessionTimestamp: '2026-06-05T12:00:00.000Z',
          scenarioId: 's1',
          scenarioName: 'Scenario',
          source: 'kovaaks',
          isImported: true,
          score: 102,
          accuracy: 91,
          kills: 11,
          misses: 1,
        },
      ],
      sessionContextOverview: [
        {
          category: 'tracking',
          blocks: 3,
          warmupPercentage: 20,
          fatigueRate: 25,
          consistencyStdDev: 6,
          peakPosition: 1,
        },
      ],
      dailyContextEntries: [
        {
          date: '2026-06-05',
          habitId: 'h1',
          sleepQuality: 'good',
          focusLevel: 'focused',
          energyLevel: 'high',
          gymToday: false,
          updatedAt: '2026-06-05',
        },
      ],
      referenceDate: '2026-06-06',
    })

    expect(profile.consistency.trainingDaysThisWeek).toBeGreaterThan(0)
    expect(profile.recovery.status).toBeTruthy()
    expect(profile.warmupTendency).toBe('minimal')
    expect(profile.fatigueTendency).toBe('low')
    expect(profile.performanceStabilityScore).toBeGreaterThan(0)
    expect(profile.contextAdherencePercent).toBeGreaterThan(0)
  })
})
