import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { buildImportExternalId } from '../../dedup'
import {
  buildKovaaksSourceSessionKey,
  parseKovaaksFilename,
} from './filename'
import { parseKovaaksFile } from './parser'

const fixturesDir = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'fixtures'
)

const habitId = '11111111-1111-4111-8111-111111111111'

function loadFixture(fileName: string): string {
  return fs.readFileSync(path.join(fixturesDir, fileName), 'utf8')
}

describe('Kovaaks session dedup keys', () => {
  it('uses different external_ids for the same scenario at different timestamps', () => {
    const fileA =
      'Tile Frenzy Mini - Challenge - 2026.04.14-17.55.55 Stats.csv'
    const fileB =
      'Tile Frenzy Mini - Challenge - 2026.05.06-17.57.56 Stats.csv'

    const sessionA = parseKovaaksFile(fileA, loadFixture(fileA))
    const sessionB = parseKovaaksFile(fileB, loadFixture(fileB))

    expect(sessionA.ok && sessionB.ok).toBe(true)
    if (!sessionA.ok || !sessionB.ok) return

    expect(sessionA.sessions[0].sourceSessionKey).toBe(
      '2026.04.14-17.55.55|tile frenzy mini'
    )
    expect(sessionB.sessions[0].sourceSessionKey).toBe(
      '2026.05.06-17.57.56|tile frenzy mini'
    )

    const externalIdA = buildImportExternalId(
      habitId,
      'kovaaks',
      sessionA.sessions[0].sourceSessionKey
    )
    const externalIdB = buildImportExternalId(
      habitId,
      'kovaaks',
      sessionB.sessions[0].sourceSessionKey
    )

    expect(externalIdA).not.toBe(externalIdB)
  })

  it('uses unique external_ids for different scenarios at the same timestamp', () => {
    const keyA = buildKovaaksSourceSessionKey(
      '2026.05.15-22.15.51',
      '1wall6targets TE'
    )
    const keyB = buildKovaaksSourceSessionKey(
      '2026.05.15-22.15.51',
      '1wall6targets TE Small'
    )

    const externalIdA = buildImportExternalId(habitId, 'kovaaks', keyA)
    const externalIdB = buildImportExternalId(habitId, 'kovaaks', keyB)

    expect(externalIdA).not.toBe(externalIdB)
  })

  it('produces the same external_id when the same CSV is imported twice', () => {
    const fileName =
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv'
    const parsed = parseKovaaksFile(fileName, loadFixture(fileName))

    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const key = parsed.sessions[0].sourceSessionKey
    const first = buildImportExternalId(habitId, 'kovaaks', key)
    const second = buildImportExternalId(habitId, 'kovaaks', key)

    expect(first).toBe(second)
    expect(key).toBe('2026.05.15-22.15.51|1wall6targets te')
  })

  it('derives sourceSessionKey from filename timestamp and summary scenario', () => {
    const fileName =
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv'
    const result = parseKovaaksFile(fileName, loadFixture(fileName))

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.sessions[0].sourceSessionKey).toBe(
      '2026.05.15-22.15.51|1wall6targets te'
    )
    expect(result.sessions[0].rawMetadata?.nativeSessionId).toBe(
      '3e50391f3c3f484c10a4b8fb362ded17'
    )
  })

  it('uses the filename session key even when summary Hash is present', () => {
    const fileName =
      'Tile Frenzy Mini - Challenge - 2026.04.14-17.55.55 Stats.csv'
    const result = parseKovaaksFile(fileName, loadFixture(fileName))

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.sessions[0].sourceSessionKey).toBe(
      '2026.04.14-17.55.55|tile frenzy mini'
    )
    expect(result.sessions[0].rawMetadata?.nativeSessionId).toBe(
      '53bd6e9a4e8a14d0ea6b53d00b320b4c'
    )
  })

  it('uses the filename session key when Hash is empty', () => {
    const fileName =
      '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv'
    const content = loadFixture(fileName).replace(
      'Hash:,3e50391f3c3f484c10a4b8fb362ded17',
      'Hash:,'
    )

    const result = parseKovaaksFile(fileName, content)

    expect(result.ok).toBe(true)
    if (!result.ok) return

    expect(result.sessions[0].sourceSessionKey).toBe(
      '2026.05.15-22.15.51|1wall6targets te'
    )
  })
})

describe('Kovaaks fixture session keys', () => {
  it('assigns a unique filename-based sourceSessionKey to every fixture CSV', () => {
    const fileNames = fs
      .readdirSync(fixturesDir)
      .filter((fileName) => fileName.endsWith('.csv'))
      .sort()

    const keys = new Set<string>()

    for (const fileName of fileNames) {
      const result = parseKovaaksFile(fileName, loadFixture(fileName))
      expect(result.ok).toBe(true)
      if (!result.ok) return

      const filenameResult = parseKovaaksFilename(fileName)
      expect(filenameResult.ok).toBe(true)
      if (!filenameResult.ok) return

      const expectedKey = buildKovaaksSourceSessionKey(
        filenameResult.filenameTimestamp,
        result.sessions[0].scenarioName
      )

      expect(result.sessions[0].sourceSessionKey).toBe(expectedKey)
      keys.add(result.sessions[0].sourceSessionKey)
    }

    expect(keys.size).toBe(fileNames.length)
  })
})
