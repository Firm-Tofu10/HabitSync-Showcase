import { describe, expect, it } from 'vitest'

import type { CanonicalSession } from './adapters/types'
import { buildImportLogMetadata } from './log-metadata'

const baseSession: CanonicalSession = {
  source: 'kovaaks',
  rawFileName: '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
  sourceSessionKey: '2026.05.15-22.15.51|1wall6targets te',
  sessionTimestamp: new Date(2026, 4, 15, 22, 15, 51),
  sessionDate: '2026-05-15',
  scenarioName: '1wall6targets TE',
  metricValues: {
    Accuracy: 95.4248,
    Score: 139.320267,
    Kills: 146,
    Misses: 7,
  },
  rawMetadata: {
    nativeSessionId: '3e50391f3c3f484c10a4b8fb362ded17',
    sourceVersion: '3.6.1',
    challengeStart: '2026.05.15-22.15.51',
    hitCount: 146,
    missCount: 7,
    fightTime: 60,
  },
}

describe('buildImportLogMetadata', () => {
  it('stores import provenance and non-metric summary fields', () => {
    expect(buildImportLogMetadata(baseSession)).toEqual({
      sourceSessionKey: '2026.05.15-22.15.51|1wall6targets te',
      originalFilename:
        '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
      nativeSessionId: '3e50391f3c3f484c10a4b8fb362ded17',
      summary: {
        sourceVersion: '3.6.1',
        challengeStart: '2026.05.15-22.15.51',
        hitCount: 146,
        fightTime: 60,
      },
    })
  })

  it('does not duplicate normalized metric values from rawMetadata', () => {
    const metadata = buildImportLogMetadata(baseSession)

    expect(metadata).not.toHaveProperty('hitCount')
    expect(metadata).not.toHaveProperty('missCount')
    expect(metadata).not.toHaveProperty('score')
    expect(metadata.summary).not.toHaveProperty('missCount')
    expect(metadata.summary).toHaveProperty('hitCount', 146)
  })

  it('includes parse warnings when present', () => {
    const metadata = buildImportLogMetadata({
      ...baseSession,
      parseWarnings: ['Scenario name mismatch: filename "A" vs summary "B"'],
    })

    expect(metadata.parseWarnings).toEqual([
      'Scenario name mismatch: filename "A" vs summary "B"',
    ])
  })

  it('returns minimal metadata when rawMetadata is absent', () => {
    expect(
      buildImportLogMetadata({
        ...baseSession,
        rawMetadata: undefined,
      })
    ).toEqual({
      sourceSessionKey: '2026.05.15-22.15.51|1wall6targets te',
      originalFilename:
        '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
    })
  })
})
