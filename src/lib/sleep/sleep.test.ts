import { describe, expect, it } from 'vitest'

import {
  buildSleepLogMetadata,
  parseSleepEntries,
  SLEEP_CONFIDENCE_VALUES,
  SLEEP_INITIALIZATION_SOURCES,
  SLEEP_METRIC_NAMES,
} from '@/lib/sleep'

describe('sleep logging metadata', () => {
  it('builds canonical sleep metadata', () => {
    expect(
      buildSleepLogMetadata({
        durationHours: 7.5,
        confidence: SLEEP_CONFIDENCE_VALUES.USER_REPORTED,
      })
    ).toEqual({
      entryType: 'sleep',
      sleepDurationHours: 7.5,
      confidence: 'user_reported',
    })
  })

  it('marks bootstrap rows as estimated initialization records', () => {
    expect(
      buildSleepLogMetadata({
        durationHours: 7.5,
        confidence: SLEEP_CONFIDENCE_VALUES.ESTIMATED,
        initializationSource: SLEEP_INITIALIZATION_SOURCES.ALPHA_BOOTSTRAP,
      })
    ).toEqual({
      entryType: 'sleep',
      sleepDurationHours: 7.5,
      confidence: 'estimated',
      initializationSource: 'alpha_bootstrap',
    })
  })

  it('parses sleep entries from log_entries rows', () => {
    const entries = parseSleepEntries([
      {
        id: 'log-1',
        date: '2026-07-12',
        source: 'sleep',
        session_timestamp: '2026-07-12T13:00:00.000Z',
        created_at: '2026-07-12T13:05:00.000Z',
        metadata: {
          entryType: 'sleep',
          sleepDurationHours: 7.5,
          confidence: 'estimated',
          initializationSource: 'alpha_bootstrap',
        },
        log_entries: [
          {
            value: 7.5,
            metrics: { name: SLEEP_METRIC_NAMES.DURATION },
          },
        ],
      },
    ])

    expect(entries).toHaveLength(1)
    expect(entries[0]?.durationHours).toBe(7.5)
    expect(entries[0]?.confidence).toBe('estimated')
    expect(entries[0]?.initializationSource).toBe('alpha_bootstrap')
  })
})
