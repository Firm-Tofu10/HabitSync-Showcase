import { describe, expect, it, vi } from 'vitest'

import type { CanonicalSession } from './adapters/types'
import { writeImportLog } from './log-writer'
import type { ResolvedMetricEntry } from './metric-resolver'

const userId = 'user-11111111-1111-4111-8111-111111111111'
const habitId = '11111111-1111-4111-8111-111111111111'
const scenarioId = 'scenario-22222222-2222-4222-8222-222222222222'
const externalId = 'abc123external'

const session: CanonicalSession = {
  source: 'kovaaks',
  rawFileName: '1wall6targets TE - Challenge - 2026.05.15-22.15.51 Stats.csv',
  sourceSessionKey: '3e50391f3c3f484c10a4b8fb362ded17',
  sessionTimestamp: new Date(2026, 4, 15, 22, 15, 51),
  sessionDate: '2026-05-15',
  scenarioName: '1wall6targets TE',
  metricValues: {
    Accuracy: 95.4248,
    Score: 139.320267,
    Kills: 146,
    Misses: 7,
  },
}

const metricEntries: ResolvedMetricEntry[] = [
  { metricId: 'm-acc', name: 'Accuracy', value: 95.4248 },
  { metricId: 'm-score', name: 'Score', value: 139.320267 },
  { metricId: 'm-kills', name: 'Kills', value: 146 },
  { metricId: 'm-misses', name: 'Misses', value: 7 },
]

function createWriteInput(
  overrides: Partial<Parameters<typeof writeImportLog>[1]> = {}
) {
  return {
    userId,
    habitId,
    scenarioId,
    externalId,
    session,
    metricEntries,
    ...overrides,
  }
}

describe('writeImportLog', () => {
  it('throws when metricEntries is empty', async () => {
    const supabase = { from: vi.fn() } as never

    await expect(
      writeImportLog(supabase, createWriteInput({ metricEntries: [] }))
    ).rejects.toThrow('metricEntries must not be empty')
  })

  it('inserts a logs header and log_entries rows', async () => {
    const logsInsertSingle = vi.fn().mockResolvedValue({
      data: { id: 'log-123' },
      error: null,
    })
    const logsInsertSelect = vi.fn().mockReturnValue({ single: logsInsertSingle })
    const logsInsert = vi.fn().mockReturnValue({ select: logsInsertSelect })

    const entriesInsert = vi.fn().mockResolvedValue({ error: null })

    const logsDeleteEq = vi.fn()
    const logsDelete = vi.fn().mockReturnValue({ eq: logsDeleteEq })

    const from = vi.fn().mockImplementation((table: string) => {
      if (table === 'logs') {
        return {
          insert: logsInsert,
          delete: logsDelete,
        }
      }

      if (table === 'log_entries') {
        return { insert: entriesInsert }
      }

      throw new Error(`Unexpected table: ${table}`)
    })

    const supabase = { from } as never

    const result = await writeImportLog(supabase, createWriteInput())

    expect(logsInsert).toHaveBeenCalledWith({
      user_id: userId,
      habit_id: habitId,
      scenario_id: scenarioId,
      date: '2026-05-15',
      session_timestamp: session.sessionTimestamp.toISOString(),
      source: 'kovaaks',
      external_id: externalId,
      metadata: {
        sourceSessionKey: session.sourceSessionKey,
        originalFilename: session.rawFileName,
      },
    })
    expect(entriesInsert).toHaveBeenCalledWith([
      { log_id: 'log-123', metric_id: 'm-acc', value: 95.4248 },
      { log_id: 'log-123', metric_id: 'm-score', value: 139.320267 },
      { log_id: 'log-123', metric_id: 'm-kills', value: 146 },
      { log_id: 'log-123', metric_id: 'm-misses', value: 7 },
    ])
    expect(logsDelete).not.toHaveBeenCalled()
    expect(result).toEqual({ logId: 'log-123', entryCount: 4 })
  })

  it('throws when logs insertion fails', async () => {
    const logsInsertSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { message: 'permission denied' },
    })
    const logsInsertSelect = vi.fn().mockReturnValue({ single: logsInsertSingle })
    const logsInsert = vi.fn().mockReturnValue({ select: logsInsertSelect })
    const from = vi.fn().mockReturnValue({ insert: logsInsert })
    const supabase = { from } as never

    await expect(
      writeImportLog(supabase, createWriteInput())
    ).rejects.toThrow('Failed to insert log: permission denied')
  })

  it('compensates by deleting the log when log_entries insertion fails', async () => {
    const logsInsertSingle = vi.fn().mockResolvedValue({
      data: { id: 'log-456' },
      error: null,
    })
    const logsInsertSelect = vi.fn().mockReturnValue({ single: logsInsertSingle })
    const logsInsert = vi.fn().mockReturnValue({ select: logsInsertSelect })

    const entriesInsert = vi
      .fn()
      .mockResolvedValue({ error: { message: 'duplicate key value' } })

    const logsDeleteEq = vi.fn().mockResolvedValue({ error: null })
    const logsDelete = vi.fn().mockReturnValue({ eq: logsDeleteEq })

    const from = vi.fn().mockImplementation((table: string) => {
      if (table === 'logs') {
        return {
          insert: logsInsert,
          delete: logsDelete,
        }
      }

      if (table === 'log_entries') {
        return { insert: entriesInsert }
      }

      throw new Error(`Unexpected table: ${table}`)
    })

    const supabase = { from } as never

    await expect(
      writeImportLog(supabase, createWriteInput())
    ).rejects.toThrow('Failed to insert log entries: duplicate key value')

    expect(logsDeleteEq).toHaveBeenCalledWith('id', 'log-456')
  })

  it('throws a combined error when compensation delete also fails', async () => {
    const logsInsertSingle = vi.fn().mockResolvedValue({
      data: { id: 'log-789' },
      error: null,
    })
    const logsInsertSelect = vi.fn().mockReturnValue({ single: logsInsertSingle })
    const logsInsert = vi.fn().mockReturnValue({ select: logsInsertSelect })

    const entriesInsert = vi
      .fn()
      .mockResolvedValue({ error: { message: 'entries failed' } })

    const logsDeleteEq = vi
      .fn()
      .mockResolvedValue({ error: { message: 'delete failed' } })
    const logsDelete = vi.fn().mockReturnValue({ eq: logsDeleteEq })

    const from = vi.fn().mockImplementation((table: string) => {
      if (table === 'logs') {
        return {
          insert: logsInsert,
          delete: logsDelete,
        }
      }

      if (table === 'log_entries') {
        return { insert: entriesInsert }
      }

      throw new Error(`Unexpected table: ${table}`)
    })

    const supabase = { from } as never

    await expect(
      writeImportLog(supabase, createWriteInput())
    ).rejects.toThrow(
      'Failed to insert log entries: entries failed. Failed to compensate orphaned log log-789: delete failed'
    )
  })
})
