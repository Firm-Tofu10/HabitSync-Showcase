import { createHash } from 'node:crypto'
import { describe, expect, it, vi } from 'vitest'

import { buildImportExternalId, checkImportDuplicate } from './dedup'

import { buildImportExternalId } from './dedup'

describe('buildImportExternalId', () => {
  const habitId = '11111111-1111-4111-8111-111111111111'
  const source = 'kovaaks' as const
  const sourceSessionKey = '2026.05.15-22.15.51|1wall6targets te'

  it('hashes habit_id|source|sourceSessionKey with SHA-256 hex', () => {
    const preimage = `${habitId}|${source}|${sourceSessionKey}`
    const expected = createHash('sha256').update(preimage, 'utf8').digest('hex')

    expect(buildImportExternalId(habitId, source, sourceSessionKey)).toBe(
      expected
    )
  })

  it('is stable for repeated calls', () => {
    const first = buildImportExternalId(habitId, source, sourceSessionKey)
    const second = buildImportExternalId(habitId, source, sourceSessionKey)

    expect(first).toBe(second)
  })

  it('changes when habit_id, source, or sourceSessionKey changes', () => {
    const base = buildImportExternalId(habitId, source, sourceSessionKey)

    expect(
      buildImportExternalId('22222222-2222-4222-8222-222222222222', source, sourceSessionKey)
    ).not.toBe(base)
    expect(
      buildImportExternalId(habitId, 'aim_lab', sourceSessionKey)
    ).not.toBe(base)
    expect(
      buildImportExternalId(habitId, source, 'different-session-key')
    ).not.toBe(base)
  })

  it('trims whitespace from sourceSessionKey', () => {
    expect(
      buildImportExternalId(habitId, source, `  ${sourceSessionKey}  `)
    ).toBe(buildImportExternalId(habitId, source, sourceSessionKey))
  })

  it('throws when sourceSessionKey is empty', () => {
    expect(() => buildImportExternalId(habitId, source, '')).toThrow(
      'sourceSessionKey must not be empty'
    )
    expect(() => buildImportExternalId(habitId, source, '   ')).toThrow(
      'sourceSessionKey must not be empty'
    )
  })
})

describe('checkImportDuplicate', () => {
  const habitId = '11111111-1111-4111-8111-111111111111'
  const source = 'kovaaks' as const
  const sourceSessionKey = '2026.05.15-22.15.51|1wall6targets te'
  const externalId = buildImportExternalId(habitId, source, sourceSessionKey)

  function createMockSupabase(result: {
    data: { id: string } | null
    error: { message: string } | null
  }) {
    const maybeSingle = vi.fn().mockResolvedValue(result)
    const eqExternalId = vi.fn().mockReturnValue({ maybeSingle })
    const eqSource = vi.fn().mockReturnValue({ eq: eqExternalId })
    const eqHabitId = vi.fn().mockReturnValue({ eq: eqSource })
    const select = vi.fn().mockReturnValue({ eq: eqHabitId })
    const from = vi.fn().mockReturnValue({ select })

    return {
      client: { from } as never,
      spies: { from, select, eqHabitId, eqSource, eqExternalId, maybeSingle },
    }
  }

  it('returns isDuplicate false when no existing log is found', async () => {
    const { client } = createMockSupabase({ data: null, error: null })

    const result = await checkImportDuplicate(
      client,
      habitId,
      source,
      sourceSessionKey
    )

    expect(result).toEqual({
      externalId,
      isDuplicate: false,
    })
  })

  it('returns isDuplicate true with existingLogId when a log exists', async () => {
    const { client } = createMockSupabase({
      data: { id: 'log-123' },
      error: null,
    })

    const result = await checkImportDuplicate(
      client,
      habitId,
      source,
      sourceSessionKey
    )

    expect(result).toEqual({
      externalId,
      isDuplicate: true,
      existingLogId: 'log-123',
    })
  })

  it('throws when the duplicate lookup fails', async () => {
    const { client } = createMockSupabase({
      data: null,
      error: { message: 'permission denied' },
    })

    await expect(
      checkImportDuplicate(client, habitId, source, sourceSessionKey)
    ).rejects.toThrow('Failed to check import duplicate: permission denied')
  })
})
