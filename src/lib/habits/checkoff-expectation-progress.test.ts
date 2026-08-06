import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'

import {
  countCheckoffSessionsInCalendarWeek,
  resolveCheckoffSessionTargetProgressCount,
} from './checkoff-expectation-progress'

describe('checkoff-expectation-progress', () => {
  it('counts calendar-week sessions by log entry rather than distinct days', () => {
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
    ]

    expect(countCheckoffSessionsInCalendarWeek(logs, '2026-07-12')).toBe(3)
  })

  it('uses session count for weekly and workday session targets', () => {
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-11' }),
    ]

    expect(
      resolveCheckoffSessionTargetProgressCount({
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
        logs,
        referenceDate: '2026-07-12',
        activeDaysThisWeek: 2,
      })
    ).toBe(3)

    expect(
      resolveCheckoffSessionTargetProgressCount({
        expectation: {
          frequency: 'workdays',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'medium',
        },
        logs,
        referenceDate: '2026-07-12',
        activeDaysThisWeek: 2,
      })
    ).toBe(3)
  })

  it('keeps active-day progress for daily expectations', () => {
    expect(
      resolveCheckoffSessionTargetProgressCount({
        expectation: {
          frequency: 'daily',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'low',
        },
        logs: [
          buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        ],
        referenceDate: '2026-07-12',
        activeDaysThisWeek: 1,
      })
    ).toBe(1)
  })

  it('excludes explicit no outcomes from weekly session counts', () => {
    const logs = [
      buildLogDisplayRecord({
        logId: 'yes',
        date: '2026-07-10',
        metadata: { completionOutcome: 'yes' },
      }),
      buildLogDisplayRecord({
        logId: 'no',
        date: '2026-07-11',
        metadata: { completionOutcome: 'no' },
      }),
      buildLogDisplayRecord({ logId: 'legacy', date: '2026-07-12' }),
    ]

    expect(countCheckoffSessionsInCalendarWeek(logs, '2026-07-12')).toBe(2)
  })
})
