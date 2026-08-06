import { describe, expect, it, vi } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import {
  analyzeDashboardFocusPropsIntegrity,
  logDashboardFocusPropsIntegrity,
} from '@/lib/debug/dashboard-focus-props-integrity'
import { formatDashboardPipelineDivergence } from '@/lib/debug/dashboard-pipeline-diagnostics'
import { traceDashboardPipeline } from '@/lib/debug/dashboard-pipeline-trace'
import { composeTodaysFocus } from '@/lib/focus'
import type { Database } from '@/lib/database.types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'

function makePodcastsHabit(): HabitRow {
  return {
    id: 'podcasts',
    name: 'Podcasts',
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      },
    },
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  } as HabitRow
}

describe('dashboard focus props integrity', () => {
  it('reports ok when dashboard binds the canonical presentation object', () => {
    const habit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
      referenceDate: REFERENCE_DATE,
    })

    const pipeline = assembleDashboardFocusPipeline({
      summaries: [summary],
      habits: [habit],
      activeHabits: [habit],
      goalIndex: null,
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const report = analyzeDashboardFocusPropsIntegrity(
      pipeline.todaysFocusPresentation,
      pipeline.todaysFocusPresentation
    )

    expect(report.status).toBe('ok')
    expect(report.issues).toHaveLength(0)
  })

  it('warns when duplicate assembly recreates arrays with identical content', () => {
    const habit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
      referenceDate: REFERENCE_DATE,
    })

    const first = assembleDashboardFocusPipeline({
      summaries: [summary],
      habits: [habit],
      activeHabits: [habit],
      goalIndex: null,
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const second = assembleDashboardFocusPipeline({
      summaries: [summary],
      habits: [habit],
      activeHabits: [habit],
      goalIndex: null,
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const report = analyzeDashboardFocusPropsIntegrity(
      first.todaysFocusPresentation,
      second.todaysFocusPresentation
    )

    expect(report.status).toBe('warn')
    expect(report.issues[0]?.sameContent).toBe(true)
    expect(report.issues[0]?.sameReference).toBe(false)
    expect(report.issues[0]?.reason).toContain('duplicate pipeline assembly')
  })

  it('errors when bound props contain different habit ids', () => {
    const podcastsHabit = makePodcastsHabit()
    const sqlHabit = {
      ...makePodcastsHabit(),
      id: 'sql',
      name: 'SQL',
    } as HabitRow

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
      referenceDate: REFERENCE_DATE,
    })

    const sqlSummary = buildCustomCheckoffPlatformSummary({
      habit: sqlHabit,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })

    const canonical = composeTodaysFocus({
      navigableSummaries: [
        { href: '/habit/podcasts', summary: podcastSummary },
        { href: '/habit/sql', summary: sqlSummary },
      ],
      goalIndex: null,
      habits: [podcastsHabit, sqlHabit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const bound = composeTodaysFocus({
      navigableSummaries: [{ href: '/habit/sql', summary: sqlSummary }],
      goalIndex: null,
      habits: [sqlHabit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const report = analyzeDashboardFocusPropsIntegrity(canonical, bound)

    expect(report.status).toBe('error')
    expect(report.issues.some((issue) => issue.severity === 'error')).toBe(true)
  })

  it('logs info without throwing when integrity is ok', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {})
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})

    logDashboardFocusPropsIntegrity({ status: 'ok', issues: [] })

    expect(info).toHaveBeenCalled()
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()

    info.mockRestore()
    warn.mockRestore()
    error.mockRestore()
  })
})

describe('dashboard pipeline divergence reporting', () => {
  it('returns null divergence detail when pipeline is healthy', () => {
    const habit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
      referenceDate: REFERENCE_DATE,
    })

    const pipeline = assembleDashboardFocusPipeline({
      summaries: [summary],
      habits: [habit],
      activeHabits: [habit],
      goalIndex: null,
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const trace = traceDashboardPipeline({
      summaries: [summary],
      habits: [habit],
      activeHabits: [habit],
      goalIndex: null,
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
      precomputedPipeline: pipeline,
      dashboardProps: {
        remaining: pipeline.todaysFocusPresentation.remaining,
        completedToday: pipeline.todaysFocusPresentation.completedToday,
        needsPlanningNextPeriod: pipeline.todaysFocusPresentation.needsPlanningNextPeriod,
        progress: pipeline.todaysFocusPresentation.progress,
      },
    })

    expect(trace.divergence).toBeNull()
    expect(formatDashboardPipelineDivergence(trace)).toBeNull()
    // C7 Stage 3B: weekly session target ≠ Habit Day RE complete — stays Remaining.
    expect(trace.remainingFocusItems.map((item) => item.habitId)).toContain('podcasts')
  })
})
