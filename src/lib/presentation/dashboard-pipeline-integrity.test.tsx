/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/components/dashboard/DashboardCompactHabitCard', () => ({
  DashboardCompactHabitCard: ({ summary }: { summary: { habitName: string } }) => (
    <div data-testid="habit-card">{summary.habitName}</div>
  ),
}))

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import {
  DashboardTodaysFocusSection,
  selectDashboardTodaysFocusRenderModel,
} from '@/components/dashboard/DashboardTodaysFocusSection'
import { traceDashboardPipeline } from '@/lib/debug/dashboard-pipeline-trace'
import { composeTodaysFocus } from '@/lib/focus'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'
import {
  buildDashboardTodaysFocusRenderModel,
  analyzeDashboardFocusPropsIntegrity,
} from '@/lib/presentation/dashboard-todays-focus-render'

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

function makeReadingHabit(): HabitRow {
  return {
    id: 'reading',
    name: 'Reading / Audiobooks',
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

function makeSqlHabit(): HabitRow {
  return {
    id: 'sql',
    name: 'SQL',
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'high',
      },
    },
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  } as HabitRow
}

const THREE_SESSIONS_ONE_DAY = [
  buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
  buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
  buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
]

describe('dashboard pipeline integrity', () => {
  it('composeTodaysFocus → render model → props remain identical references', () => {
    const podcastsHabit = makePodcastsHabit()
    const readingHabit = makeReadingHabit()
    const sqlHabit = makeSqlHabit()

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: THREE_SESSIONS_ONE_DAY,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })
    const sqlSummary = buildCustomCheckoffPlatformSummary({
      habit: sqlHabit,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })

    const habits = [podcastsHabit, readingHabit, sqlHabit]
    const summaries = [podcastSummary, readingSummary, sqlSummary]
    const relationships: HabitRelationship[] = [
      {
        id: 'rel-1',
        userId: 'user-1',
        sourceHabitId: 'reading',
        targetHabitId: 'podcasts',
        relationshipType: 'equivalent',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    const pipeline = assembleDashboardFocusPipeline({
      summaries,
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const presentation = pipeline.todaysFocusPresentation
    const renderModel = buildDashboardTodaysFocusRenderModel(
      presentation,
      REFERENCE_DATE,
      new Map(habits.map((habit) => [habit.id, habit.archetype_config]))
    )

    expect(presentation.remaining.map((item) => item.habitId)).toEqual(
      renderModel.remaining.map((item) => item.habitId)
    )
    // C7: weekly session target ≠ Habit Day RE complete — stays Remaining without AF/period RE.
    expect(presentation.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(presentation.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
    // Equivalent reading suppressed from Remaining when podcasts AF-satisfies (group overlay).
    expect(presentation.remaining.map((item) => item.habitId)).not.toContain('reading')

    const props = {
      remaining: presentation.remaining,
      completedToday: presentation.completedToday,
      needsPlanningNextPeriod: presentation.needsPlanningNextPeriod,
      progress: presentation.progress,
    }

    expect(analyzeDashboardFocusPropsIntegrity(presentation, presentation).status).toBe('ok')

    const trace = traceDashboardPipeline({
      summaries,
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
      precomputedPipeline: pipeline,
      dashboardProps: props,
    })

    expect(trace.divergence).toBeNull()
    expect(trace.remainingFocusItems.map((item) => item.habitId)).toContain('podcasts')
  })

  it('dashboard section renders exactly the focus engine remaining and completed cards', () => {
    const podcastsHabit = makePodcastsHabit()
    const sqlHabit = makeSqlHabit()

    const presentation = composeTodaysFocus({
      navigableSummaries: [
        {
          href: '/habit/podcasts',
          summary: buildCustomCheckoffPlatformSummary({
            habit: podcastsHabit,
            logs: THREE_SESSIONS_ONE_DAY,
            referenceDate: REFERENCE_DATE,
          }),
        },
        {
          href: '/habit/sql',
          summary: buildCustomCheckoffPlatformSummary({
            habit: sqlHabit,
            logs: [],
            referenceDate: REFERENCE_DATE,
          }),
        },
      ],
      goalIndex: null,
      habits: [podcastsHabit, sqlHabit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const props = {
      presentation,
      referenceDate: REFERENCE_DATE,
    }

    const renderModel = selectDashboardTodaysFocusRenderModel(
      props,
      new Map([
        [podcastsHabit.id, podcastsHabit.archetype_config],
        [sqlHabit.id, sqlHabit.archetype_config],
      ])
    )

    render(<DashboardTodaysFocusSection {...props} />)

    for (const item of renderModel.remaining) {
      expect(screen.getAllByText(item.habitName).length).toBeGreaterThan(0)
    }

    for (const item of renderModel.completedToday) {
      expect(screen.getAllByText(item.habitName).length).toBeGreaterThan(0)
    }

    if (!renderModel.remaining.some((item) => item.habitId === 'podcasts')) {
      const remainingSection = document.querySelector('[data-focus-section="remaining"]')
      expect(remainingSection?.textContent ?? '').not.toContain('Podcasts')
    }

    expect(renderModel.remaining.map((item) => item.habitId)).toEqual(
      presentation.remaining.map((item) => item.habitId)
    )
  })

  it('flags duplicate assembly as warn when props arrays are recreated with same content', () => {
    const podcastsHabit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: THREE_SESSIONS_ONE_DAY,
      referenceDate: REFERENCE_DATE,
    })

    const presentation = composeTodaysFocus({
      navigableSummaries: [{ href: '/habit/podcasts', summary }],
      goalIndex: null,
      habits: [podcastsHabit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const report = analyzeDashboardFocusPropsIntegrity(presentation, {
      remaining: [...presentation.remaining],
      completedToday: presentation.completedToday,
      needsPlanningNextPeriod: presentation.needsPlanningNextPeriod,
      progress: presentation.progress,
    })

    expect(report.status).toBe('warn')
    expect(report.issues[0]?.field).toBe('remaining')
    expect(report.issues[0]?.sameContent).toBe(true)
  })

  it('errors when bound remaining habit ids differ from canonical', () => {
    const podcastsHabit = makePodcastsHabit()
    const sqlHabit = makeSqlHabit()
    const presentation = composeTodaysFocus({
      navigableSummaries: [
        {
          href: '/habit/podcasts',
          summary: buildCustomCheckoffPlatformSummary({
            habit: podcastsHabit,
            logs: THREE_SESSIONS_ONE_DAY,
            referenceDate: REFERENCE_DATE,
          }),
        },
        {
          href: '/habit/sql',
          summary: buildCustomCheckoffPlatformSummary({
            habit: sqlHabit,
            logs: [],
            referenceDate: REFERENCE_DATE,
          }),
        },
      ],
      goalIndex: null,
      habits: [podcastsHabit, sqlHabit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    const mismatchedRemaining =
      presentation.remaining.length > 0
        ? [
            {
              ...presentation.remaining[0],
              habitId: 'podcasts',
              navigable: {
                ...presentation.remaining[0].navigable,
                summary: {
                  ...presentation.remaining[0].navigable.summary,
                  habitId: 'podcasts',
                  habitName: 'Podcasts',
                },
              },
            },
          ]
        : []

    const report = analyzeDashboardFocusPropsIntegrity(presentation, {
      remaining: mismatchedRemaining,
      completedToday: presentation.completedToday,
      needsPlanningNextPeriod: presentation.needsPlanningNextPeriod,
      progress: presentation.progress,
    })

    expect(report.status).toBe('error')
  })
})
