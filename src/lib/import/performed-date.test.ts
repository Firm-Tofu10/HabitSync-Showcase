import { describe, expect, it } from 'vitest'

import type { CanonicalSession } from './adapters/types'
import { applyPerformedDateToSession } from './performed-date'

const baseSession: CanonicalSession = {
  source: 'kovaaks',
  rawFileName: 'Tile Frenzy - Challenge - 2026.05.15-22.15.51 Stats.csv',
  sourceSessionKey: 'abc123',
  sessionTimestamp: new Date('2026-05-15T22:15:51.000Z'),
  sessionDate: '2026-05-15',
  scenarioName: 'Tile Frenzy',
  metricValues: { Score: 100, Accuracy: 95, Kills: 10, Misses: 1 },
}

describe('applyPerformedDateToSession', () => {
  it('overrides filename-derived session date with the selected performed date', () => {
    const updated = applyPerformedDateToSession(baseSession, '2026-07-06', {
      calendarTodayDateKey: '2026-07-06',
    })

    expect(updated.sessionDate).toBe('2026-07-06')
    expect(updated.sessionTimestamp.toISOString()).toBe('2026-07-06T12:00:00.000Z')
    expect(updated.sourceSessionKey).toBe(baseSession.sourceSessionKey)
    expect(updated.metricValues).toEqual(baseSession.metricValues)
  })

  it('rejects performed dates outside the backdate window', () => {
    expect(() =>
      applyPerformedDateToSession(baseSession, '2026-06-01', {
        calendarTodayDateKey: '2026-07-06',
      })
    ).toThrow(/14 days/)
  })
})
