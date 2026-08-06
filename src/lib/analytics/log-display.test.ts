import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from './types'
import {
  formatLogDisplayTimestamp,
  formatLogLoggedAt,
  formatLogMetricValue,
  formatLogSourceBadgeLabel,
  formatLogSourceLabel,
  getLogDisplayMetrics,
} from './log-display'

describe('log display formatting', () => {
  const importedLog: LogDisplayRecord = {
    logId: 'log-1',
    date: '2026-05-15',
    performedAt: '2026-05-16T02:15:51.000Z',
    loggedAt: '2026-05-16T02:16:00.000Z',
    sessionTimestamp: '2026-05-16T02:15:51.000Z',
    scenarioId: 'scenario-a',
    scenarioName: '1wall6targets TE',
    source: 'kovaaks',
    isImported: true,
    score: 139.32,
    accuracy: 95.4248,
    kills: 146,
    misses: 7,
  }

  it('formats performed-at timestamp for display', () => {
    expect(formatLogDisplayTimestamp(importedLog)).toMatch(/2026/)
    expect(formatLogDisplayTimestamp(importedLog)).not.toBe('2026-05-15')
  })

  it('formats logged-at for audit display', () => {
    expect(formatLogLoggedAt(importedLog)).toMatch(/May/)
    expect(
      formatLogLoggedAt({
        ...importedLog,
        loggedAt: null,
      })
    ).toBeNull()
  })

  it('formats accuracy with percent unit', () => {
    expect(formatLogMetricValue(95.4248, { unit: '%', digits: 2 })).toBe(
      '95.42%'
    )
  })

  it('formats null metrics as em dash', () => {
    expect(formatLogMetricValue(null)).toBe('—')
  })

  it('formats source labels', () => {
    expect(formatLogSourceLabel('kovaaks')).toBe('Kovaaks')
    expect(formatLogSourceLabel('manual')).toBe('Manual')
  })

  it('formats badge labels in uppercase', () => {
    expect(formatLogSourceBadgeLabel('kovaaks')).toBe('KOVAAKS')
  })

  it('builds metric cells for imported logs', () => {
    expect(getLogDisplayMetrics(importedLog)).toEqual([
      { label: 'Score', value: '139.32' },
      { label: 'Accuracy', value: '95.42%' },
      { label: 'Kills', value: '146' },
      { label: 'Misses', value: '7' },
    ])
  })

  it('builds metric cells for manual logs from legacy values', () => {
    expect(
      getLogDisplayMetrics({
        ...importedLog,
        isImported: false,
        source: 'manual',
        score: 8000,
        accuracy: 88,
        kills: 120,
        misses: null,
      })
    ).toEqual([
      { label: 'Score', value: '8000' },
      { label: 'Accuracy', value: '88.00%' },
      { label: 'Kills', value: '120' },
      { label: 'Misses', value: '—' },
    ])
  })
})
