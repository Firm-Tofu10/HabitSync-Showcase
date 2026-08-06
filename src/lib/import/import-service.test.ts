import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { CanonicalSession, ImportAdapter } from './adapters/types'
import { importFiles } from './import-service'

const mocks = vi.hoisted(() => ({
  buildImportExternalId: vi.fn(),
  checkImportDuplicate: vi.fn(),
  preflightHabitMetrics: vi.fn(),
  resolveMetricValues: vi.fn(),
  createScenarioCache: vi.fn(),
  resolveScenario: vi.fn(),
  writeImportLog: vi.fn(),
}))

vi.mock('./dedup', () => ({
  buildImportExternalId: mocks.buildImportExternalId,
  checkImportDuplicate: mocks.checkImportDuplicate,
}))

vi.mock('./metric-resolver', () => ({
  preflightHabitMetrics: mocks.preflightHabitMetrics,
  resolveMetricValues: mocks.resolveMetricValues,
}))

vi.mock('./scenario-resolver', () => ({
  createScenarioCache: mocks.createScenarioCache,
  resolveScenario: mocks.resolveScenario,
}))

vi.mock('./log-writer', () => ({
  writeImportLog: mocks.writeImportLog,
}))

const userId = 'user-11111111-1111-4111-8111-111111111111'
const habitId = '11111111-1111-4111-8111-111111111111'

const sessionA: CanonicalSession = {
  source: 'kovaaks',
  rawFileName: 'a.csv',
  sourceSessionKey: 'hash-a',
  sessionTimestamp: new Date(2026, 4, 15, 22, 0, 0),
  sessionDate: '2026-05-15',
  scenarioName: 'Scenario A',
  metricValues: { Accuracy: 90, Score: 100, Kills: 10, Misses: 1 },
}

const sessionB: CanonicalSession = {
  ...sessionA,
  rawFileName: 'b.csv',
  sourceSessionKey: 'hash-b',
  scenarioName: 'Scenario B',
}

const adapter: ImportAdapter = {
  source: 'kovaaks',
  requiredMetricNames: ['Accuracy', 'Score', 'Kills', 'Misses'],
  parseFile: vi.fn(),
}

function createSupabase(ownership: { data: { id: string } | null; error: null }) {
  const maybeSingle = vi.fn().mockResolvedValue(ownership)
  const eqUserId = vi.fn().mockReturnValue({ maybeSingle })
  const eqHabitId = vi.fn().mockReturnValue({ eq: eqUserId })
  const select = vi.fn().mockReturnValue({ eq: eqHabitId })
  const from = vi.fn().mockReturnValue({ select })

  return { from } as never
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createScenarioCache.mockReturnValue(new Map())
  mocks.preflightHabitMetrics.mockResolvedValue({
    ok: true,
    metricsCache: new Map([
      ['Accuracy', { id: 'm-acc', name: 'Accuracy' }],
      ['Score', { id: 'm-score', name: 'Score' }],
      ['Kills', { id: 'm-kills', name: 'Kills' }],
      ['Misses', { id: 'm-misses', name: 'Misses' }],
    ]),
  })
  mocks.buildImportExternalId.mockImplementation(
    (_habitId, _source, key: string) => `external-${key}`
  )
  mocks.checkImportDuplicate.mockResolvedValue({
    externalId: 'external-hash-a',
    isDuplicate: false,
  })
  mocks.resolveScenario.mockResolvedValue({
    scenarioId: 'scenario-1',
    created: false,
    resolvedName: 'Scenario A',
  })
  mocks.resolveMetricValues.mockReturnValue({
    ok: true,
    entries: [{ metricId: 'm-score', name: 'Score', value: 100 }],
    unmappedKeys: [],
  })
  mocks.writeImportLog.mockResolvedValue({ logId: 'log-1', entryCount: 1 })
})

describe('importFiles', () => {
  it('rejects imports when habit ownership verification fails', async () => {
    const supabase = createSupabase({ data: null, error: null })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result).toEqual({
      filesReceived: 1,
      imported: 0,
      skippedDuplicates: 0,
      failed: 0,
      newScenarios: [],
      errors: [{ fileName: '(batch)', reason: 'Habit not found or access denied' }],
      warnings: [],
    })
    expect(mocks.preflightHabitMetrics).not.toHaveBeenCalled()
  })

  it('fails fast when required metrics are missing from the habit', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    mocks.preflightHabitMetrics.mockResolvedValue({
      ok: false,
      missingRequired: ['Accuracy', 'Misses'],
    })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.imported).toBe(0)
    expect(result.errors).toEqual([
      {
        fileName: '(batch)',
        reason: 'Missing required metrics: Accuracy, Misses',
      },
    ])
  })

  it('records parse failures without importing sessions', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({
      ok: false,
      rawFileName: 'bad.csv',
      errors: ['Invalid filename'],
    })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'bad.csv', content: 'x' }],
    })

    expect(result.failed).toBe(1)
    expect(result.errors).toEqual([
      { fileName: 'bad.csv', reason: 'Invalid filename' },
    ])
    expect(mocks.writeImportLog).not.toHaveBeenCalled()
  })

  it('imports multiple sessions from one file', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({
      ok: true,
      sessions: [sessionA, sessionB],
    })
    mocks.checkImportDuplicate
      .mockResolvedValueOnce({ externalId: 'external-hash-a', isDuplicate: false })
      .mockResolvedValueOnce({ externalId: 'external-hash-b', isDuplicate: false })
    mocks.buildImportExternalId
      .mockReturnValueOnce('external-hash-a')
      .mockReturnValueOnce('external-hash-b')

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'bulk.csv', content: 'x' }],
    })

    expect(result.imported).toBe(2)
    expect(mocks.writeImportLog).toHaveBeenCalledTimes(2)
  })

  it('accepts calendar today on import when default performed date was yesterday', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })

    await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
      performedDate: '2026-07-07',
      calendarTodayDateKey: '2026-07-07',
    })

    expect(mocks.writeImportLog).toHaveBeenCalledWith(
      supabase,
      expect.objectContaining({
        session: expect.objectContaining({
          sessionDate: '2026-07-07',
        }),
      })
    )
  })

  it('applies performedDate to every imported session before writing', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })

    await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
      performedDate: '2026-07-06',
      calendarTodayDateKey: '2026-07-06',
      referenceDate: '2026-07-06',
    })

    expect(mocks.writeImportLog).toHaveBeenCalledWith(
      supabase,
      expect.objectContaining({
        session: expect.objectContaining({
          sessionDate: '2026-07-06',
          sessionTimestamp: new Date('2026-07-06T12:00:00.000Z'),
        }),
      })
    )
  })

  it('skips batch duplicate sessions within the same import', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({
      ok: true,
      sessions: [sessionA, { ...sessionA, scenarioName: 'Scenario A duplicate row' }],
    })
    mocks.buildImportExternalId.mockReturnValue('external-hash-a')

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'dup.csv', content: 'x' }],
    })

    expect(result.imported).toBe(1)
    expect(result.skippedDuplicates).toBe(1)
    expect(mocks.checkImportDuplicate).toHaveBeenCalledTimes(1)
    expect(mocks.writeImportLog).toHaveBeenCalledTimes(1)
  })

  it('skips database duplicate sessions', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })
    mocks.checkImportDuplicate.mockResolvedValue({
      externalId: 'external-hash-a',
      isDuplicate: true,
      existingLogId: 'log-existing',
    })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.skippedDuplicates).toBe(1)
    expect(mocks.writeImportLog).not.toHaveBeenCalled()
  })

  it('surfaces parseWarnings in ImportResult.warnings', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({
      ok: true,
      sessions: [
        {
          ...sessionA,
          parseWarnings: ['Scenario name mismatch: filename "A" vs summary "B"'],
        },
      ],
    })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.warnings).toEqual([
      {
        fileName: 'a.csv',
        reason: 'Scenario name mismatch: filename "A" vs summary "B"',
      },
    ])
  })

  it('records newly created scenarios', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })
    mocks.resolveScenario.mockResolvedValue({
      scenarioId: 'scenario-new',
      created: true,
      resolvedName: 'Scenario A',
    })

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.newScenarios).toEqual(['Scenario A'])
  })

  it('counts write failures as failed sessions', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })
    mocks.writeImportLog.mockRejectedValue(new Error('Failed to insert log: permission denied'))

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.failed).toBe(1)
    expect(result.errors).toEqual([
      { fileName: 'a.csv', reason: 'Failed to insert log: permission denied' },
    ])
  })

  it('treats duplicate log insert races as skipped duplicates', async () => {
    const supabase = createSupabase({ data: { id: habitId }, error: null })
    adapter.parseFile = vi.fn().mockReturnValue({ ok: true, sessions: [sessionA] })
    mocks.writeImportLog.mockRejectedValue(
      new Error('Failed to insert log: duplicate key value violates unique constraint')
    )

    const result = await importFiles({
      supabase,
      userId,
      habitId,
      adapter,
      files: [{ fileName: 'a.csv', content: 'x' }],
    })

    expect(result.skippedDuplicates).toBe(1)
    expect(result.failed).toBe(0)
  })
})
