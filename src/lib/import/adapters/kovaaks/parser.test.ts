import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { computeKovaaksAccuracy } from './metric-map.config'
import { buildKovaaksSourceSessionKey, parseKovaaksFilename } from './filename'
import { parseKovaaksFile } from './parser'

const fixturesDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures'
)

const FIXTURE_EXPECTATIONS: Record<
  string,
  {
    scenarioName: string
    hash: string
    score: number
    kills: number
    misses: number
    accuracy: number
    sessionDate: string
    sessionTimestamp: Date
  }
> = {
  '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv': {
    scenarioName: '1wall6targets TE',
    hash: '3e50391f3c3f484c10a4b8fb362ded17',
    score: 139.320267,
    kills: 146,
    misses: 7,
    accuracy: 95.4248,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 15, 51),
  },
  '1wall6targets TE Small - Challenge - 2026.05.15-22.18.02 Stats.csv': {
    scenarioName: '1wall6targets TE Small',
    hash: 'e97e2f04fd87c267f9c1675658140f48',
    score: 105.141594,
    kills: 109,
    misses: 4,
    accuracy: 96.4602,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 18, 2),
  },
  'Air Dodge - Challenge - 2026.05.15-22.27.34 Stats.csv': {
    scenarioName: 'Air Dodge',
    hash: '5ddd76a87fe959748ace46130e696c77',
    score: 59.78183,
    kills: 7,
    misses: 14260,
    accuracy: 35.7889,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 27, 34),
  },
  'Bounce 180 Tracking - Challenge - 2026.05.15-22.34.21 Stats.csv': {
    scenarioName: 'Bounce 180 Tracking',
    hash: '34eb3c5e616da024acf883f4ac7ec524',
    score: 57,
    kills: 57,
    misses: 246,
    accuracy: 53.6723,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 34, 21),
  },
  'Pokeball Frenzy Auto Small - Challenge - 2026.05.15-22.31.45 Stats.csv': {
    scenarioName: 'Pokeball Frenzy Auto Small',
    hash: '1556a65450b99f19a2a4708a14c34969',
    score: 37,
    kills: 37,
    misses: 10,
    accuracy: 96.633,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 31, 45),
  },
  'Reflex Flick - Fair - Challenge - 2026.05.15-22.19.05 Stats.csv': {
    scenarioName: 'Reflex Flick - Fair',
    hash: 'a51ec6c2d75ccb78bdb0d20bf4ce9cb7',
    score: 3424.657471,
    kills: 50,
    misses: 23,
    accuracy: 68.4932,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 19, 5),
  },
  'Target Switching 360 Thin - Challenge - 2026.05.15-22.30.52 Stats.csv': {
    scenarioName: 'Target Switching 360 Thin',
    hash: '123f99c6b569849439050dceb8255758',
    score: 10584,
    kills: 52,
    misses: 13406,
    accuracy: 46.247,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 30, 52),
  },
  'Thin Aiming Long - Challenge - 2026.05.15-22.21.15 Stats.csv': {
    scenarioName: 'Thin Aiming Long',
    hash: '3a5aabeed03bd10e4d437104ff1b425b',
    score: 1346,
    kills: 6,
    misses: 3045,
    accuracy: 30.6536,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 21, 15),
  },
  'Thin Aiming Short - Challenge - 2026.05.15-22.20.11 Stats.csv': {
    scenarioName: 'Thin Aiming Short',
    hash: '5c68f0ed9712d090331301c103e843f3',
    score: 627,
    kills: 3,
    misses: 4586,
    accuracy: 12.0276,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 20, 11),
  },
  'Tile Frenzy Mini - Challenge - 2026.05.15-22.13.39 Stats.csv': {
    scenarioName: 'Tile Frenzy Mini',
    hash: '53bd6e9a4e8a14d0ea6b53d00b320b4c',
    score: 98.150948,
    kills: 102,
    misses: 4,
    accuracy: 96.2264,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 13, 39),
  },
  'fuglaaXYShortstrafes - Challenge - 2026.05.15-22.29.47 Stats.csv': {
    scenarioName: 'fuglaaXYShortstrafes',
    hash: 'f70140c4840b846b556ce9488ac1688e',
    score: 261,
    kills: 0,
    misses: 335,
    accuracy: 43.7919,
    sessionDate: '2026-05-15',
    sessionTimestamp: new Date(2026, 4, 15, 22, 29, 47),
  },
}

function loadFixture(fileName: string): string {
  return fs.readFileSync(path.join(fixturesDir, fileName), 'utf8')
}

function expectSingleSession(
  result: ReturnType<typeof parseKovaaksFile>
): asserts result is { ok: true; sessions: [typeof result extends { ok: true } ? result['sessions'][number] : never] } {
  expect(result.ok).toBe(true)
  if (!result.ok) return
  expect(result.sessions).toHaveLength(1)
}

describe('computeKovaaksAccuracy', () => {
  it('computes percentage from hit and miss counts', () => {
    expect(computeKovaaksAccuracy(146, 7)).toBe(95.4248)
  })

  it('throws when total shots are zero', () => {
    expect(() => computeKovaaksAccuracy(0, 0)).toThrow(
      'Cannot compute Accuracy: Hit Count + Miss Count is 0'
    )
  })
})

describe('parseKovaaksFile fixtures', () => {
  const fixtureFiles = Object.keys(FIXTURE_EXPECTATIONS).sort()

  it.each(fixtureFiles)('parses %s', (fileName) => {
    const expected = FIXTURE_EXPECTATIONS[fileName]
    const result = parseKovaaksFile(fileName, loadFixture(fileName))

    expectSingleSession(result)
    if (!result.ok) return

    const session = result.sessions[0]

    expect(session.source).toBe('kovaaks')
    expect(session.rawFileName).toBe(fileName)
    expect(session.scenarioName).toBe(expected.scenarioName)
    expect(session.scenarioSourceId).toBeUndefined()

    const filenameResult = parseKovaaksFilename(fileName)
    expect(filenameResult.ok).toBe(true)
    if (!filenameResult.ok) return

    expect(session.sourceSessionKey).toBe(
      buildKovaaksSourceSessionKey(
        filenameResult.filenameTimestamp,
        expected.scenarioName
      )
    )
    expect(session.sessionTimestamp).toEqual(expected.sessionTimestamp)
    expect(session.sessionDate).toBe(expected.sessionDate)
    expect(session.parseWarnings).toBeUndefined()
    expect(session.metricValues).toEqual({
      Score: expected.score,
      Kills: expected.kills,
      Misses: expected.misses,
      Accuracy: expected.accuracy,
    })
    expect(session.rawMetadata?.nativeSessionId).toBe(expected.hash)
    expect(session.rawMetadata?.missCount).toBe(expected.misses)
    expect(Object.keys(session.metricValues).sort()).toEqual([
      'Accuracy',
      'Kills',
      'Misses',
      'Score',
    ])
  })
})

describe('parseKovaaksFile failures', () => {
  it('rejects invalid filenames before parsing content', () => {
    const result = parseKovaaksFile(
      'invalid.csv',
      loadFixture('1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv')
    )

    expect(result).toEqual({
      ok: false,
      rawFileName: 'invalid.csv',
      errors: [
        'Filename must match: {Scenario Name} - Challenge - YYYY.MM.DD-HH.MM.SS Stats.csv',
      ],
    })
  })

  it('rejects files with fewer than four sections', () => {
    const result = parseKovaaksFile(
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
      'Kill #,Timestamp\n1,00:00:00.000'
    )

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.errors[0]).toContain('Expected 4 CSV sections')
  })

  it('rejects summaries missing required fields', () => {
    const content = [
      'Kill #,Timestamp',
      '',
      'Weapon,Shots',
      'pistol,1',
      '',
      'Score:,100',
      'Scenario:,Test',
      'Hash:,abc',
      '',
      'Input Lag:,0',
    ].join('\n')

    const result = parseKovaaksFile(
      'Test - Challenge - 2026.05.15-22.15.51 Stats.csv',
      content
    )

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.errors).toContain('Missing summary field: Kills')
    expect(result.errors).toContain('Missing summary field: Hit Count')
    expect(result.errors).toContain('Missing summary field: Miss Count')
  })

  it('uses the filename session key when Hash is empty', () => {
    const content = loadFixture(
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv'
    ).replace('Hash:,3e50391f3c3f484c10a4b8fb362ded17', 'Hash:,')

    const result = parseKovaaksFile(
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
      content
    )

    expectSingleSession(result)
    if (!result.ok) return

    expect(result.sessions[0].sourceSessionKey).toBe(
      '2026.05.15-22.15.51|1wall6targets te'
    )
  })

  it('records a warning when filename and summary scenario names differ', () => {
    const content = loadFixture(
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv'
    ).replace('Scenario:,1wall6targets TE', 'Scenario:,Different Scenario')

    const result = parseKovaaksFile(
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
      content
    )

    expectSingleSession(result)
    if (!result.ok) return

    const session = result.sessions[0]

    expect(session.scenarioName).toBe('Different Scenario')
    expect(session.parseWarnings).toEqual([
      'Scenario name mismatch: filename "1wall6targets TE" vs summary "Different Scenario"',
    ])
  })
})
