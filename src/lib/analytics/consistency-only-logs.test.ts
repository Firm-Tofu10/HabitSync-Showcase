import { describe, expect, it } from 'vitest'

import {
  filterPerformanceLogs,
  isConsistencyOnlyLog,
} from './consistency-only-logs'
import type { LogDisplayRecord } from './types'

function log(source: string, date: string): LogDisplayRecord {
  return {
    logId: `log-${date}-${source}`,
    date,
    performedAt: `${date}T12:00:00.000Z`,
    loggedAt: `${date}T18:00:00.000Z`,
    sessionTimestamp: `${date}T12:00:00.000Z`,
    scenarioId: null,
    scenarioName: null,
    source,
    isImported: source === 'kovaaks',
    score: source === 'developer' ? null : 100,
    accuracy: null,
    kills: null,
    misses: null,
  }
}

describe('consistency-only logs', () => {
  it('identifies developer activity rows', () => {
    expect(isConsistencyOnlyLog(log('developer', '2026-07-06'))).toBe(true)
    expect(isConsistencyOnlyLog(log('kovaaks', '2026-07-06'))).toBe(false)
  })

  it('filters developer rows out of performance log pipelines', () => {
    const logs = [
      log('kovaaks', '2026-07-05'),
      log('developer', '2026-07-06'),
      log('manual', '2026-07-04'),
    ]

    expect(filterPerformanceLogs(logs).map((entry) => entry.source)).toEqual([
      'kovaaks',
      'manual',
    ])
  })
})
