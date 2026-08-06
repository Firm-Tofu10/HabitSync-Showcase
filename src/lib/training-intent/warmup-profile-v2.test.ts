import { describe, expect, it } from 'vitest'

import type { PracticeBlock } from '@/lib/analytics/session-context'

import { buildWarmupProfileV2 } from './warmup-profile-v2'

function block(
  category: PracticeBlock['category'],
  warmupCount: number,
  warmupPct: number
): PracticeBlock {
  return {
    blockId: `block-${category}-${warmupCount}`,
    scenarioId: 's1',
    scenarioName: 'Scenario',
    category,
    startTime: '2026-06-08T10:00:00.000Z',
    endTime: '2026-06-08T10:15:00.000Z',
    sessionCount: 3,
    sessions: [],
    metricId: 'score',
    metricName: 'Score',
    metricUnit: 'points',
    metricDirection: 'higher_better',
    warmupProfile: {
      warmupSessionCount: warmupCount,
      warmupDurationMinutes: 5,
      warmupPercentage: warmupPct,
    },
    peakProfile: {
      bestSession: null,
      bestMetricValues: {},
      peakPositionInBlock: 1,
    },
    fatigueProfile: {
      fatigueDetected: false,
      postPeakDeclinePercent: null,
      sessionsAfterPeak: 0,
    },
    consistencyProfile: {
      variance: null,
      standardDeviation: null,
      scoreSpread: null,
    },
    formProfile: {
      blockPeakForm: 100,
      blockAverageForm: 95,
      firstAttemptForm: 90,
    },
  }
}

describe('buildWarmupProfileV2', () => {
  it('identifies fastest and slowest categories', () => {
    const profile = buildWarmupProfileV2({
      practiceBlocks: [
        block('tracking', 1, 10),
        block('clicking', 3, 45),
        block('switching', 2, 30),
      ],
      categorySignals: [],
    })

    expect(profile.fastestCategories).toContain('tracking')
    expect(profile.slowestCategories).toContain('clicking')
    expect(profile.sampleBlockCount).toBe(3)
  })
})
