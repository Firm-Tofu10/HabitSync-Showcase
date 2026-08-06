import { describe, expect, it } from 'vitest'

import { computeConsistencyStreak, computeLongestStreak } from '@/lib/consistency'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'
import type { LogDisplayRecord } from '@/lib/analytics/types'

/**
 * Regression: imported sessions attributed to filename dates create calendar gaps
 * when batch-imported on a single performed day. Streak reflects performedAt days.
 */
describe('Aim streak date attribution', () => {
  const referenceDate = '2026-07-06'

  function aimLog(date: string): LogDisplayRecord {
    return {
      logId: `log-${date}`,
      date,
      performedAt: `${date}T12:00:00.000Z`,
      loggedAt: `${date}T18:00:00.000Z`,
      sessionTimestamp: `${date}T12:00:00.000Z`,
      scenarioId: 'sc-1',
      scenarioName: 'Drill',
      source: 'kovaaks',
      isImported: true,
      score: 100,
      accuracy: 90,
      kills: 10,
      misses: 1,
    }
  }

  it('shows how filename-spread dates break current streak vs longest', () => {
    // Two recent performed days but a gap before them — current streak is 2, longest is 14.
    const filenameSpreadDates = [
      ...Array.from({ length: 14 }, (_, index) => {
        const day = String(index + 1).padStart(2, '0')
        return `2026-06-${day}`
      }),
      '2026-07-05',
      '2026-07-06',
    ]

    const trainingDates = [...new Set(filenameSpreadDates)].sort()
    expect(computeConsistencyStreak(trainingDates, { referenceDate })).toBe(2)
    expect(computeLongestStreak(trainingDates)).toBe(14)
  })

  it('restores continuity when imports share the selected performed date', () => {
    const logs = [
      aimLog('2026-07-06'),
      aimLog('2026-07-06'),
      aimLog('2026-07-05'),
      aimLog('2026-07-04'),
    ]

    const trainingDates = extractTrainingDates(logs)
    expect(trainingDates).toEqual(['2026-07-04', '2026-07-05', '2026-07-06'])
    expect(computeConsistencyStreak(trainingDates, { referenceDate })).toBe(3)
  })

  it('includes developer activity days in streak without performance metrics', () => {
    const logs = [
      aimLog('2026-07-04'),
      {
        ...aimLog('2026-07-05'),
        logId: 'dev-1',
        source: 'developer',
        isImported: false,
        score: null,
        accuracy: null,
        kills: null,
        misses: null,
      },
      aimLog('2026-07-06'),
    ]

    const trainingDates = extractTrainingDates(logs)
    expect(computeConsistencyStreak(trainingDates, { referenceDate })).toBe(3)
  })
})
