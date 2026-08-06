import { describe, expect, it } from 'vitest'

import { pickPrimaryMetricName } from '@/components/visualizations/integration/model-helpers'
import { mergeTrendRows } from '@/components/visualizations/chart-data'
import { buildMetricTimeline } from '@/lib/visualization'
import {
  aimCanonicalLogRow,
  createLogsFetchSupabase,
} from '@/lib/validation/logging-pipeline-fixtures'

import type { LogDisplayRecord } from './types'
import {
  fetchLogsForDisplay,
  fetchSessionsForHabit,
  POSTGREST_PAGE_SIZE,
} from './fetch-sessions'

const HABIT_ID = 'habit-aim-1'
const TARGET_LOG_ID = 'newest-session-1001'

function buildImportedDisplayRecord(
  overrides: Partial<LogDisplayRecord> = {}
): LogDisplayRecord {
  return {
    logId: 'log-imported',
    date: '2026-05-15',
    performedAt: '2026-05-16T02:15:51.000Z',
    loggedAt: '2026-05-16T02:16:00.000Z',
    sessionTimestamp: '2026-05-16T02:15:51.000Z',
    scenarioId: 'scenario-a',
    scenarioName: '1wall6targets TE',
    source: 'kovaaks',
    isImported: true,
    score: 139.32,
    accuracy: 95.4248,
    kills: 146,
    misses: 7,
    ...overrides,
  }
}

function buildPaginatedSessionRows(total: number) {
  const rows = Array.from({ length: total }, (_, index) => {
    const day = String((index % 28) + 1).padStart(2, '0')
    return aimCanonicalLogRow({
      id: `session-${index + 1}`,
      date: `2026-01-${day}`,
      session_timestamp: `2026-01-${day}T12:00:00.000Z`,
      created_at: `2026-01-${day}T18:00:00.000Z`,
    })
  })

  rows[rows.length - 1] = aimCanonicalLogRow({
    id: TARGET_LOG_ID,
    date: '2026-07-08',
    session_timestamp: '2026-07-08T12:00:00.000Z',
    created_at: '2026-07-09T02:32:38.166386Z',
    scenario_id: 'scenario-newest',
    scenarios: { name: 'Aimerz+ Week #7 - Suavetrack' },
  })

  return rows
}

describe('LogDisplayRecord contract', () => {
  it('marks imported sessions explicitly', () => {
    expect(buildImportedDisplayRecord().isImported).toBe(true)
  })

  it('supports manual sessions without normalized metrics', () => {
    const manual: LogDisplayRecord = {
      logId: 'log-manual',
      date: '2026-05-20',
      performedAt: '2026-05-20T12:00:00.000Z',
      loggedAt: '2026-05-20T18:00:00.000Z',
      sessionTimestamp: null,
      scenarioId: null,
      scenarioName: 'Custom Drill',
      source: 'manual',
      isImported: false,
      score: 9000,
      accuracy: 91.5,
      kills: 100,
      misses: null,
    }

    expect(manual.isImported).toBe(false)
    expect(manual.scenarioName).toBe('Custom Drill')
  })
})

describe('fetchSessionsForHabit pagination', () => {
  it('returns all sessions when habit exceeds PostgREST page size', async () => {
    const totalRows = POSTGREST_PAGE_SIZE + 14
    const rows = buildPaginatedSessionRows(totalRows)
    const supabase = createLogsFetchSupabase(rows)

    const sessions = await fetchSessionsForHabit(supabase, HABIT_ID)

    expect(sessions).toHaveLength(totalRows)
    expect(sessions.some((session) => session.logId === TARGET_LOG_ID)).toBe(true)
    expect(sessions.at(-1)?.logId).toBe(TARGET_LOG_ID)
    expect(sessions.at(-1)?.date).toBe('2026-07-08')
  })

  it('keeps the newest session on the Performance Timeline x-axis', async () => {
    const rows = buildPaginatedSessionRows(POSTGREST_PAGE_SIZE + 14)
    const sessions = await fetchSessionsForHabit(createLogsFetchSupabase(rows), HABIT_ID)
    const metricName = pickPrimaryMetricName(sessions)
    const timeline = buildMetricTimeline(sessions, {
      id: 'aim-performance-timeline',
      title: 'Performance Timeline',
      question: 'Am I improving?',
      metricName,
      archetypeId: 'aim_training',
    })
    const chartRows = mergeTrendRows(timeline)

    expect(chartRows.rows.at(-1)?.x).toBe('2026-07-08')
    expect(
      timeline.lines[0]?.points.some(
        (point) => point.x === '2026-07-08' && point.label?.includes('Suavetrack')
      )
    ).toBe(true)
  })
})

describe('fetchLogsForDisplay pagination', () => {
  it('returns all display logs when habit exceeds PostgREST page size', async () => {
    const totalRows = POSTGREST_PAGE_SIZE + 5
    const rows = buildPaginatedSessionRows(totalRows)
    const supabase = createLogsFetchSupabase(rows)

    const logs = await fetchLogsForDisplay(supabase, HABIT_ID)

    expect(logs).toHaveLength(totalRows)
    expect(logs.some((log) => log.logId === TARGET_LOG_ID)).toBe(true)
  })
})
