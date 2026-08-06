import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'

import {
  filterCheckoffSuccessfulLogs,
  resolveCheckoffCompletionOutcome,
  resolveCheckoffDayOutcome,
  resolveLatestCheckoffOutcomeByDate,
} from './checkoff-completion-outcome'

describe('checkoff-completion-outcome', () => {
  it('treats missing metadata as successful completion (backwards compatible)', () => {
    expect(resolveCheckoffCompletionOutcome(null)).toBe('yes')
    expect(resolveCheckoffCompletionOutcome(undefined)).toBe('yes')
    expect(resolveCheckoffCompletionOutcome({ entryType: 'developer_activity' })).toBe('yes')
  })

  it('reads explicit yes and no outcomes', () => {
    expect(
      resolveCheckoffCompletionOutcome({
        entryType: 'developer_activity',
        completionOutcome: 'yes',
      })
    ).toBe('yes')
    expect(
      resolveCheckoffCompletionOutcome({
        entryType: 'developer_activity',
        completionOutcome: 'no',
      })
    ).toBe('no')
  })

  it('filters explicit no logs from successful completions', () => {
    const logs = [
      buildLogDisplayRecord({
        logId: 'yes',
        date: '2026-07-14',
        metadata: { completionOutcome: 'yes' },
      }),
      buildLogDisplayRecord({
        logId: 'no',
        date: '2026-07-14',
        metadata: { completionOutcome: 'no' },
      }),
      buildLogDisplayRecord({
        logId: 'legacy',
        date: '2026-07-13',
      }),
    ]

    expect(filterCheckoffSuccessfulLogs(logs).map((log) => log.logId)).toEqual(['yes', 'legacy'])
  })

  it('resolves Habit Day outcome from the latest log that day', () => {
    const logs = [
      buildLogDisplayRecord({
        logId: 'older-yes',
        date: '2026-07-14',
        performedAt: '2026-07-14T08:00:00.000Z',
        metadata: { completionOutcome: 'yes' },
      }),
      buildLogDisplayRecord({
        logId: 'newer-no',
        date: '2026-07-14',
        performedAt: '2026-07-14T12:00:00.000Z',
        metadata: { completionOutcome: 'no' },
      }),
    ]

    expect(resolveCheckoffDayOutcome(logs, '2026-07-14')).toBe('no')
    expect(resolveLatestCheckoffOutcomeByDate(logs).get('2026-07-14')).toBe('no')
    expect(resolveCheckoffDayOutcome(logs, '2026-07-13')).toBeNull()
  })
})
