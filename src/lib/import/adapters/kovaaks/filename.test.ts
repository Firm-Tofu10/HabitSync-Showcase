import { describe, expect, it } from 'vitest'

import {
  buildKovaaksSourceSessionKey,
  formatKovaaksSessionDate,
  normalizeScenarioKey,
  normalizeScenarioName,
  parseKovaaksFilename,
} from './filename'

describe('normalizeScenarioName', () => {
  it('trims and collapses whitespace', () => {
    expect(normalizeScenarioName('  1wall6targets  TE  ')).toBe(
      '1wall6targets TE'
    )
  })
})

describe('normalizeScenarioKey', () => {
  it('lowercases for dedup keys', () => {
    expect(normalizeScenarioKey('1Wall6Targets TE')).toBe('1wall6targets te')
  })
})

describe('buildKovaaksSourceSessionKey', () => {
  it('combines filename timestamp and normalized scenario key', () => {
    expect(
      buildKovaaksSourceSessionKey('2026.05.30-14.22.01', '1wall6targets TE')
    ).toBe('2026.05.30-14.22.01|1wall6targets te')
  })
})

describe('formatKovaaksSessionDate', () => {
  it('formats filename timestamp as YYYY-MM-DD', () => {
    expect(formatKovaaksSessionDate('2026.05.15-22.15.51')).toBe('2026-05-15')
  })
})

describe('parseKovaaksFilename', () => {
  it('parses a valid standard Kovaaks filename', () => {
    const result = parseKovaaksFilename(
      '1wall6targets TE - Challenge - 2026.05.30-14.22.01 Stats.csv'
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.rawFileName).toBe(
      '1wall6targets TE - Challenge - 2026.05.30-14.22.01 Stats.csv'
    )
    expect(result.filenameTimestamp).toBe('2026.05.30-14.22.01')
    expect(result.scenarioName).toBe('1wall6targets TE')
    expect(result.sourceSessionKey).toBe(
      '2026.05.30-14.22.01|1wall6targets te'
    )
    expect(result.sessionTimestamp).toEqual(
      new Date(2026, 4, 30, 14, 22, 1)
    )
  })

  it('parses scenario names that contain hyphens before Challenge', () => {
    const result = parseKovaaksFilename(
      'Reflex Flick - Fair - Challenge - 2026.05.15-22.19.05 Stats.csv'
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.scenarioName).toBe('Reflex Flick - Fair')
    expect(result.filenameTimestamp).toBe('2026.05.15-22.19.05')
  })

  it('uses only the basename when a path is provided', () => {
    const result = parseKovaaksFilename(
      'C:\\Kovaaks\\stats\\Pasu - Challenge - 2026.05.30-14.22.01 Stats.csv'
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.rawFileName).toBe(
      'Pasu - Challenge - 2026.05.30-14.22.01 Stats.csv'
    )
    expect(result.scenarioName).toBe('Pasu')
  })

  it('preserves special characters in scenario names', () => {
    const result = parseKovaaksFilename(
      'VT Pasu (Fast) #2 - Challenge - 2026.01.15-09.00.00 Stats.csv'
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.scenarioName).toBe('VT Pasu (Fast) #2')
    expect(result.sourceSessionKey).toBe(
      '2026.01.15-09.00.00|vt pasu (fast) #2'
    )
  })

  it('returns stable sourceSessionKey for repeated parses', () => {
    const fileName =
      '1wall6targets - Challenge - 2026.05.30-14.22.01 Stats.csv'
    const first = parseKovaaksFilename(fileName)
    const second = parseKovaaksFilename(fileName)

    expect(first.ok && second.ok).toBe(true)
    if (!first.ok || !second.ok) return

    expect(first.sourceSessionKey).toBe(second.sourceSessionKey)
  })

  it('rejects non-csv extensions', () => {
    const result = parseKovaaksFilename(
      '1wall6targets - Challenge - 2026.05.30-14.22.01 Stats.txt'
    )

    expect(result).toEqual({
      ok: false,
      rawFileName: '1wall6targets - Challenge - 2026.05.30-14.22.01 Stats.txt',
      error: 'File must be a .csv Kovaaks stats export',
    })
  })

  it('rejects filenames missing the Challenge segment', () => {
    const result = parseKovaaksFilename(
      '2026.05.30-14.22.01 - 1wall6targets Stats.csv'
    )

    expect(result.ok).toBe(false)
    if (result.ok) return

    expect(result.error).toContain('Filename must match')
  })

  it('rejects invalid timestamp segments', () => {
    const result = parseKovaaksFilename(
      '1wall6targets - Challenge - 2026.13.40-99.99.99 Stats.csv'
    )

    expect(result).toEqual({
      ok: false,
      rawFileName: '1wall6targets - Challenge - 2026.13.40-99.99.99 Stats.csv',
      error: 'Invalid timestamp in filename: 2026.13.40-99.99.99',
    })
  })

  it('rejects empty scenario names', () => {
    const result = parseKovaaksFilename(
      '   - Challenge - 2026.05.30-14.22.01 Stats.csv'
    )

    expect(result).toEqual({
      ok: false,
      rawFileName: '   - Challenge - 2026.05.30-14.22.01 Stats.csv',
      error: 'Scenario name is empty',
    })
  })
})
