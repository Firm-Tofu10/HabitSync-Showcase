import { describe, expect, it, vi } from 'vitest'

import { writeManualAimSession } from './manual-session'

const userId = 'user-11111111-1111-4111-8111-111111111111'
const habitId = '11111111-1111-4111-8111-111111111111'
const scenarioId = 'scenario-22222222-2222-4222-8222-222222222222'

function createSupabaseMock(options: {
  metrics?: Array<{ id: string; name: string }>
  logId?: string
  entriesError?: { message: string } | null
}) {
  const logId = options.logId ?? 'log-33333333-3333-4333-8333-333333333333'
  const metrics =
    options.metrics ??
    [
      { id: 'm-acc', name: 'Accuracy' },
      { id: 'm-score', name: 'Score' },
      { id: 'm-kills', name: 'Kills' },
      { id: 'm-misses', name: 'Misses' },
    ]

  const logsDeleteEq = vi.fn().mockResolvedValue({ error: null })
  const logsDelete = vi.fn(() => ({ eq: logsDeleteEq }))
  const logEntriesInsert = vi.fn().mockResolvedValue({
    error: options.entriesError ?? null,
  })

  const supabase = {
    from: vi.fn((table: string) => {
      if (table === 'metrics') {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(async () => ({ data: metrics, error: null })),
          })),
        }
      }

      if (table === 'scenarios') {
        const maybeSingle = vi.fn(async () => ({
          data: { id: scenarioId, name: 'Test Scenario' },
          error: null,
        }))
        const eqName = vi.fn(() => ({ maybeSingle }))
        const eqHabitId = vi.fn(() => ({ eq: eqName }))
        return {
          select: vi.fn(() => ({ eq: eqHabitId })),
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => ({
                data: { id: scenarioId, name: 'Test Scenario' },
                error: null,
              })),
            })),
          })),
        }
      }

      if (table === 'logs') {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn(async () => ({ data: { id: logId }, error: null })),
            })),
          })),
          delete: logsDelete,
        }
      }

      if (table === 'log_entries') {
        return {
          insert: logEntriesInsert,
        }
      }

      throw new Error(`Unexpected table: ${table}`)
    }),
  }

  return { supabase, logsDelete, logsDeleteEq, logEntriesInsert }
}

describe('writeManualAimSession', () => {
  it('writes logs header and log_entries without legacy metric columns', async () => {
    const { supabase, logEntriesInsert } = createSupabaseMock({})

    const logId = await writeManualAimSession(supabase as never, {
      userId,
      habitId,
      scenarioName: 'Test Scenario',
      accuracy: 92,
      score: 120,
      kills: 50,
      misses: 4,
      performedDate: '2026-07-08',
      calendarTodayDateKey: '2026-07-08',
    })

    expect(logId).toBe('log-33333333-3333-4333-8333-333333333333')
    expect(logEntriesInsert).toHaveBeenCalledWith([
      { log_id: logId, metric_id: 'm-acc', value: 92 },
      { log_id: logId, metric_id: 'm-score', value: 120 },
      { log_id: logId, metric_id: 'm-kills', value: 50 },
      { log_id: logId, metric_id: 'm-misses', value: 4 },
    ])
  })

  it('compensates orphaned log when log_entries insert fails', async () => {
    const { supabase, logsDelete, logsDeleteEq } = createSupabaseMock({
      entriesError: { message: 'permission denied' },
    })

    await expect(
      writeManualAimSession(supabase as never, {
        userId,
        habitId,
        scenarioName: 'Test Scenario',
        accuracy: 92,
        score: 120,
        kills: 50,
        performedDate: '2026-07-08',
        calendarTodayDateKey: '2026-07-08',
      })
    ).rejects.toThrow('Failed to insert manual session log entries')

    expect(logsDelete).toHaveBeenCalled()
    expect(logsDeleteEq).toHaveBeenCalledWith('id', 'log-33333333-3333-4333-8333-333333333333')
  })

  it('rejects when required metrics are missing on the habit', async () => {
    const { supabase } = createSupabaseMock({
      metrics: [{ id: 'm-score', name: 'Score' }],
    })

    await expect(
      writeManualAimSession(supabase as never, {
        userId,
        habitId,
        scenarioName: 'Test Scenario',
        accuracy: 92,
        score: 120,
        kills: 50,
        performedDate: '2026-07-08',
        calendarTodayDateKey: '2026-07-08',
      })
    ).rejects.toThrow('Missing required metrics')
  })
})
