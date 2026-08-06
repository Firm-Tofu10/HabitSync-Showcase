import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from '@/lib/analytics/types'

import { buildConsistencyProfile } from './consistency-analytics'

function log(date: string): LogDisplayRecord {
  return {
    logId: `log-${date}`,
    date,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: 's1',
    scenarioName: 'Scenario',
    source: 'kovaaks',
    isImported: true,
    score: 100,
    accuracy: 90,
    kills: 10,
    misses: 1,
  }
}

describe('buildConsistencyProfile', () => {
  it('computes streak and weekly training days', () => {
    const profile = buildConsistencyProfile({
      logs: [
        log('2026-06-02'),
        log('2026-06-03'),
        log('2026-06-04'),
        log('2026-06-06'),
      ],
      referenceDate: '2026-06-06',
    })

    expect(profile.currentStreak).toBe(1)
    expect(profile.trainingDaysThisWeek).toBeGreaterThanOrEqual(3)
    expect(profile.lastTrainingDate).toBe('2026-06-06')
    expect(profile.recentConsistencyScore).toBeGreaterThan(0)
  })

  it('detects longest break between training days', () => {
    const profile = buildConsistencyProfile({
      logs: [log('2026-06-01'), log('2026-06-10')],
      referenceDate: '2026-06-10',
    })

    expect(profile.longestBreakDays).toBe(9)
    expect(profile.averageGapDays).toBe(9)
  })

  it('returns zeroed profile for empty logs', () => {
    const profile = buildConsistencyProfile({
      logs: [],
      referenceDate: '2026-06-06',
    })

    expect(profile.currentStreak).toBe(0)
    expect(profile.trainingDaysThisWeek).toBe(0)
    expect(profile.recentConsistencyScore).toBe(0)
  })
})
