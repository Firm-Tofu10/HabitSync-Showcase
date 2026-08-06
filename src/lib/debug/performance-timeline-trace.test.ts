/**
 * Runtime trace: newest KovaaKs session through Performance Timeline pipeline.
 * Uses production DB snapshot (July 2026 sessions) via mocked Supabase.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { fetchSessionsForHabit } from '@/lib/analytics/fetch-sessions'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildAimHabitPlatformSummaryFromData } from '@/lib/archetypes/platform-analytics'
import { pickPrimaryMetricName } from '@/components/visualizations/integration/model-helpers'
import { mergeTrendRows } from '@/components/visualizations/chart-data'
import { buildPerformanceAnalytics } from '@/lib/performance'
import { buildMetricTimeline } from '@/lib/visualization'

const TARGET_LOG_ID = '04fb69a0-a369-46b7-927c-42e5db883dfe'
const HABIT_ID = 'c742765d-b5f6-4c67-b146-f02d2a64b753'

type ProductionLogRow = {
  id: string
  date: string
  session_timestamp: string
  created_at: string
  source: string
  scenario_id: string | null
  scenario_name: string | null
  accuracy?: number | null
  score?: number | null
  kills?: number | null
  misses?: number | null
  log_entries: Array<{
    value: number
    metrics: { id: string; name: string; unit: string | null; direction: string | null }
  }>
}

function loadProductionJulySessions(): ProductionLogRow[] {
  const snapshotPath = resolve(
    process.cwd(),
    'scripts/fixtures/production-july-2026-kovaaks-sessions.json'
  )
  return JSON.parse(readFileSync(snapshotPath, 'utf8')) as ProductionLogRow[]
}

function toSupabaseRow(row: ProductionLogRow) {
  return {
    id: row.id,
    date: row.date,
    session_timestamp: row.session_timestamp,
    created_at: row.created_at,
    source: row.source,
    accuracy: row.accuracy ?? null,
    score: row.score ?? null,
    kills: row.kills ?? null,
    misses: row.misses ?? null,
    scenario_id: row.scenario_id,
    scenarios: row.scenario_name ? { name: row.scenario_name } : null,
    log_entries: row.log_entries,
  }
}

function createMockSupabase(rows: ProductionLogRow[]) {
  const data = rows.map(toSupabaseRow)

  const select = () => {
    const orders: Array<{ column: string; ascending: boolean; nullsFirst?: boolean }> = []

    const terminal = {
      range: async (from: number, to: number) => {
        const sorted = [...data].sort((a, b) => {
          for (const { column, ascending, nullsFirst } of orders) {
            const av = a[column as keyof typeof a]
            const bv = b[column as keyof typeof b]
            let cmp = 0
            if (av == null && bv == null) cmp = 0
            else if (av == null) cmp = nullsFirst ? -1 : 1
            else if (bv == null) cmp = nullsFirst ? 1 : -1
            else if (typeof av === 'string' && typeof bv === 'string') {
              cmp = av.localeCompare(bv)
            }
            if (cmp !== 0) return ascending ? cmp : -cmp
          }
          return 0
        })
        return { data: sorted.slice(from, to + 1), error: null }
      },
    }

    const makeOrder = (remaining: number) => ({
      order: (
        column: string,
        opts?: { ascending?: boolean; nullsFirst?: boolean }
      ) => {
        orders.push({
          column,
          ascending: opts?.ascending ?? true,
          nullsFirst: opts?.nullsFirst,
        })
        return remaining <= 1 ? terminal : makeOrder(remaining - 1)
      },
    })

    return { eq: () => makeOrder(3) }
  }

  return {
    from: (table: string) => {
      if (table === 'logs') return { select }
      throw new Error(`Unexpected table: ${table}`)
    },
  }
}

describe('Performance Timeline production trace', () => {
  it('traces newest KovaaKs session through full pipeline', async () => {
    const productionRows = loadProductionJulySessions()
    const targetRow = productionRows.find((row) => row.id === TARGET_LOG_ID)
    expect(targetRow).toBeTruthy()

    const trace = {
      step1_logsRow: {
        id: targetRow!.id,
        date: targetRow!.date,
        session_timestamp: targetRow!.session_timestamp,
        created_at: targetRow!.created_at,
        source: targetRow!.source,
        scenario_name: targetRow!.scenario_name,
      },
      step2_logEntries: targetRow!.log_entries.map((entry) => ({
        metric: entry.metrics.name,
        value: entry.value,
      })),
    }

    const supabase = createMockSupabase(productionRows) as never
    const sessions = await fetchSessionsForHabit(supabase, HABIT_ID)

    const targetSession = sessions.find((s) => s.logId === TARGET_LOG_ID)
    trace.step3_fetchSessions = {
      sessionsLength: sessions.length,
      targetFound: Boolean(targetSession),
      targetSession: targetSession ?? null,
      lastSessionDate: sessions.at(-1)?.date ?? null,
      lastSessionLogId: sessions.at(-1)?.logId ?? null,
      uniqueDatesLast5: [...new Set(sessions.map((s) => s.date))].sort().slice(-5),
    }

    trace.step4_habitContextEquivalent = {
      sessionsLength: sessions.length,
      lastSessionDate: sessions.at(-1)?.date ?? null,
      lastSessionLogId: sessions.at(-1)?.logId ?? null,
      targetInSessions: Boolean(targetSession),
    }

    const trendSummaries = computeTrendSummaries(sessions)
    const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
    const performanceAnalytics = buildPerformanceAnalytics({
      sessions,
      trendSummaries,
      categoryTrendSummaries,
    })

    trace.step5_buildPerformanceAnalytics = {
      scenarioRecordsLength: performanceAnalytics.scenarioRecords.length,
      categoryRecordsLength: performanceAnalytics.categoryRecords.length,
      latestScenarioLastUpdated: performanceAnalytics.scenarioRecords
        .map((r) => r.lastUpdated)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null,
      targetScenarioRecord: performanceAnalytics.scenarioRecords.find(
        (r) => r.scopeName === 'Aimerz+ Week #7 - Suavetrack'
      ) ?? null,
    }

    const platformSummary = buildAimHabitPlatformSummaryFromData({
      habit: {
        id: HABIT_ID,
        user_id: 'trace',
        name: 'Aim Training',
        category: 'Aim',
        created_at: '2026-01-01T00:00:00.000Z',
        activity_archetype_id: 'aim_training',
        configuration: null,
      },
      sessions,
      logs: [],
      referenceDate: '2026-07-09',
      selectedIntent: 'balanced',
      userDeclaredIntent: true,
    })

    trace.step6_platformSummary = {
      receivesSessionsLength: sessions.length,
      habitPerformanceScenarioRecordsLength:
        platformSummary.habitPerformance.scenarioRecords.length,
      referenceDate: platformSummary.habitConsistency.referenceDate,
    }

    const metricName = pickPrimaryMetricName(sessions)
    const timeline = buildMetricTimeline(sessions, {
      id: 'aim-performance-timeline',
      title: 'Performance Timeline',
      question: 'Am I improving?',
      metricName,
      archetypeId: 'aim_training',
    })
    const points = timeline.lines[0]?.points ?? []

    trace.step7_buildMetricTimeline = {
      pickPrimaryMetricName: metricName,
      pointCount: points.length,
      newestXAxisDate: points.at(-1)?.x ?? null,
      newestPoint: points.at(-1) ?? null,
      targetPointsOn2026_07_08: points.filter((p) => p.x === '2026-07-08').length,
      targetScenarioPresent: points.some(
        (p) => p.label === 'Aimerz+ Week #7 - Suavetrack' && p.x === '2026-07-08'
      ),
      uniqueDatesLast5: [...new Set(points.map((p) => p.x))].sort().slice(-5),
    }

    const chartRows = mergeTrendRows(timeline)
    trace.step8_visualizationRendererInput = {
      trendSeriesKind: timeline.kind,
      trendSeriesEmpty: timeline.empty,
      linePointCount: points.length,
      chartRowCount: chartRows.rows.length,
      newestChartRowX: chartRows.rows.at(-1)?.x ?? null,
      newestChartRow: chartRows.rows.at(-1) ?? null,
      last5ChartRowDates: chartRows.rows.map((r) => r.x).slice(-5),
    }

    // eslint-disable-next-line no-console
    console.log(JSON.stringify(trace, null, 2))

    expect(targetSession).toBeTruthy()
    expect(trace.step7_buildMetricTimeline.newestXAxisDate).toBe('2026-07-08')
    expect(trace.step7_buildMetricTimeline.targetScenarioPresent).toBe(true)
  })
})
