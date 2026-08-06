import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from '@/lib/analytics/types'

import { buildRecoveryProfile } from './recovery-modeling'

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

describe('buildRecoveryProfile', () => {
  it('detects extended inactivity', () => {
    const profile = buildRecoveryProfile({
      logs: [log('2026-05-01')],
      referenceDate: '2026-06-06',
    })

    expect(profile.status).toBe('extended_inactivity')
    expect(profile.daysSinceLastTraining).toBeGreaterThanOrEqual(14)
  })

  it('detects returning from break', () => {
    const profile = buildRecoveryProfile({
      logs: [log('2026-05-20'), log('2026-06-05'), log('2026-06-06')],
      referenceDate: '2026-06-06',
    })

    expect(['returning_from_break', 'recovery_in_progress']).toContain(profile.status)
  })

  it('detects active training', () => {
    const profile = buildRecoveryProfile({
      logs: [
        log('2026-06-01'),
        log('2026-06-02'),
        log('2026-06-04'),
        log('2026-06-05'),
        log('2026-06-06'),
      ],
      referenceDate: '2026-06-06',
    })

    expect(profile.status).toBe('active_training')
    expect(profile.sessionsLast14Days).toBeGreaterThanOrEqual(5)
  })
})
