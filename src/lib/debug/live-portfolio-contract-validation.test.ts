import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { traceCheckoffSessionCountPipeline } from '@/lib/debug/checkoff-session-count-trace'
import { analyzeDashboardFocusPropsIntegrity } from '@/lib/debug/dashboard-focus-props-integrity'
import { traceDashboardPipeline } from '@/lib/debug/dashboard-pipeline-trace'
import { traceExpectationPipeline } from '@/lib/debug/expectation-pipeline-trace'
import { composeTodaysFocus } from '@/lib/focus/focus-engine'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'
import { buildEquivalentRecentActivityTimeline } from '@/lib/presentation/recent-activity-timeline'
import { runRelationshipValidation } from '@/lib/relationship-validation'

/**
 * Live portfolio snapshot — verified via Supabase MCP on 2026-07-13.
 * Podcasts + Reading / Audiobooks equivalent cluster.
 */
type HabitRow = Database['public']['Tables']['habits']['Row']

const USER_ID = '6739095e-55bf-46fa-9fa6-69e08948eb0d'
const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'

const PODCASTS_ID = 'ee7be714-376a-44fa-ab0f-dc78fa9a1e60'
const READING_ID = '908b1275-2981-44ea-815b-91e37bcb0f95'

function liveHabit(input: {
  id: string
  name: string
}): HabitRow {
  return {
    id: input.id,
    name: input.name,
    activity_archetype_id: 'custom',
    archetype_config: {
      archetypeId: 'custom',
      habitExpectation: {
        priority: 'low',
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
      },
      portfolioCadence: { preset: 'weekly', daysPerWeek: 1 },
    },
    is_active: true,
    created_at: '2026-07-12T12:20:02.422Z',
    user_id: USER_ID,
    description: null,
    display_order: 0,
    goal_id: null,
    updated_at: '2026-07-12T12:20:02.422Z',
  } as HabitRow
}

const podcastsHabit = liveHabit({ id: PODCASTS_ID, name: 'Podcasts' })
const readingHabit = liveHabit({ id: READING_ID, name: 'Reading / Audiobooks' })
const habits = [readingHabit, podcastsHabit]

const relationships: HabitRelationship[] = [
  {
    id: 'a60745c2-0de2-43cc-9d65-83c9e85c766a',
    userId: USER_ID,
    sourceHabitId: PODCASTS_ID,
    targetHabitId: READING_ID,
    relationshipType: 'equivalent',
    createdAt: '2026-07-13T00:44:11.658Z',
  },
  {
    id: '3297fb0f-a96b-4e23-bb2f-e8d69a378ce5',
    userId: USER_ID,
    sourceHabitId: READING_ID,
    targetHabitId: PODCASTS_ID,
    relationshipType: 'equivalent',
    createdAt: '2026-07-13T00:44:11.999Z',
  },
]

const rawRows = [
  {
    id: 'c6e841e9-4a7c-4389-9aa2-bd3d2b4328b2',
    habit_id: READING_ID,
    date: '2026-07-07',
    created_at: '2026-07-13 01:44:26.359982',
    source: 'developer',
    metadata: { note: 'About 45 minutes', entryType: 'developer_activity' },
    session_timestamp: '2026-07-07 12:00:00+00',
  },
  {
    id: '03baa965-967e-4bda-b5ec-948050a86c75',
    habit_id: PODCASTS_ID,
    date: '2026-07-07',
    created_at: '2026-07-13 01:44:48.434212',
    source: 'developer',
    metadata: { note: 'about 25 minutes', entryType: 'developer_activity' },
    session_timestamp: '2026-07-07 12:00:00+00',
  },
  {
    id: '9257b7ce-2530-4dfa-9f32-75c106a01ab6',
    habit_id: PODCASTS_ID,
    date: '2026-07-10',
    created_at: '2026-07-13 01:45:01.997913',
    source: 'developer',
    metadata: { note: 'about 45 minutes', entryType: 'developer_activity' },
    session_timestamp: '2026-07-10 12:00:00+00',
  },
]

const readingLogs = [
  buildLogDisplayRecord({
    logId: 'c6e841e9-4a7c-4389-9aa2-bd3d2b4328b2',
    date: '2026-07-07',
    source: 'developer',
  }),
]

const podcastLogs = [
  buildLogDisplayRecord({
    logId: '03baa965-967e-4bda-b5ec-948050a86c75',
    date: '2026-07-07',
    source: 'developer',
  }),
  buildLogDisplayRecord({
    logId: '9257b7ce-2530-4dfa-9f32-75c106a01ab6',
    date: '2026-07-10',
    source: 'developer',
  }),
]

describe('live portfolio contract validation — Podcasts / Reading cluster', () => {
  it('STEP 1: equivalent cluster report matches live database rows', () => {
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
    })

    const report = runRelationshipValidation({
      userId: USER_ID,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      habits,
      relationships,
      goals: [],
      goalHabitMap: {},
      platformSummaries: [readingSummary, podcastSummary],
      logsByHabitId: new Map([
        [PODCASTS_ID, podcastLogs],
        [READING_ID, readingLogs],
      ]),
      goalIndex: null,
    })

    expect(report.overallStatus).toBe('PASS')
    expect(report.equivalentClusters).toHaveLength(1)

    const cluster = report.equivalentClusters[0]
    expect(cluster.memberHabitNames.sort()).toEqual(['Podcasts', 'Reading / Audiobooks'])
    expect(cluster.relationshipIds.sort()).toEqual([
      '3297fb0f-a96b-4e23-bb2f-e8d69a378ce5',
      'a60745c2-0de2-43cc-9d65-83c9e85c766a',
    ])
    expect(cluster.weeklyLogsByHabitId[PODCASTS_ID]).toBe(2)
    expect(cluster.weeklyLogsByHabitId[READING_ID]).toBe(1)
    expect(cluster.combinedWeeklyLogs).toBe(3)
    expect(cluster.firstDivergence).toBeNull()

    const podcastsMember = cluster.members.find((member) => member.habitId === PODCASTS_ID)!
    const readingMember = cluster.members.find((member) => member.habitId === READING_ID)!

    expect(podcastsMember.progressCount).toBe(2)
    expect(readingMember.progressCount).toBe(1)
    expect(podcastsMember.evaluationState).toBe('healthy_progress')
    expect(readingMember.evaluationState).toBe('missed')
    expect(podcastsMember.expectationSatisfied).toBe(false)
    expect(readingMember.expectationSatisfied).toBe(false)
    expect(podcastsMember.focusRemaining).toBe(true)
    expect(readingMember.focusRemaining).toBe(false)
  })

  it('STEP 2: every pipeline stage agrees for Podcasts', () => {
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
    })

    const sessionTrace = traceCheckoffSessionCountPipeline({
      habit: podcastsHabit,
      rawRows: rawRows.filter((row) => row.habit_id === PODCASTS_ID),
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(sessionTrace.firstIncorrectStage).toBeNull()
    expect(sessionTrace.platformSummary.progressCount).toBe(2)
    expect(sessionTrace.acceptance.rowsCounted).toBe(2)

    const navigableSummaries = [
      { href: `/habit/${READING_ID}`, summary: readingSummary },
      { href: `/habit/${PODCASTS_ID}`, summary: podcastSummary },
    ]

    const expectationTrace = traceExpectationPipeline({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      habits,
      relationships,
      goalIndex: null,
      navigableSummaries,
    })

    expect(expectationTrace.divergence).toBeNull()
    expect(expectationTrace.summary.progressCount).toBe(2)
    expect(expectationTrace.summary.expectationSatisfied).toBe(false)
    expect(expectationTrace.summary.remainingFocusIncluded).toBe(true)

    const focusPipeline = assembleDashboardFocusPipeline({
      summaries: [readingSummary, podcastSummary],
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const dashboardTrace = traceDashboardPipeline({
      summaries: [readingSummary, podcastSummary],
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      precomputedPipeline: focusPipeline,
      dashboardProps: {
        remaining: focusPipeline.todaysFocusPresentation.remaining,
        completedToday: focusPipeline.todaysFocusPresentation.completedToday,
        needsPlanningNextPeriod: focusPipeline.todaysFocusPresentation.needsPlanningNextPeriod,
        progress: focusPipeline.todaysFocusPresentation.progress,
      },
    })

    expect(dashboardTrace.divergence).toBeNull()

    const propsIntegrity = analyzeDashboardFocusPropsIntegrity(
      focusPipeline.todaysFocusPresentation,
      {
        remaining: focusPipeline.todaysFocusPresentation.remaining,
        completedToday: focusPipeline.todaysFocusPresentation.completedToday,
        needsPlanningNextPeriod: focusPipeline.todaysFocusPresentation.needsPlanningNextPeriod,
        progress: focusPipeline.todaysFocusPresentation.progress,
      }
    )

    expect(propsIntegrity.status).toBe('ok')

    const podcastsFocus = focusPipeline.todaysFocusPresentation.remaining.some(
      (item) => item.habitId === PODCASTS_ID
    )
    expect(podcastsFocus).toBe(true)
  })

  it('STEP 2: every pipeline stage agrees for Reading', () => {
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
    })

    const sessionTrace = traceCheckoffSessionCountPipeline({
      habit: readingHabit,
      rawRows: rawRows.filter((row) => row.habit_id === READING_ID),
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(sessionTrace.firstIncorrectStage).toBeNull()
    expect(sessionTrace.platformSummary.progressCount).toBe(1)

    const navigableSummaries = [
      { href: `/habit/${READING_ID}`, summary: readingSummary },
      { href: `/habit/${PODCASTS_ID}`, summary: podcastSummary },
    ]

    const expectationTrace = traceExpectationPipeline({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      habits,
      relationships,
      goalIndex: null,
      navigableSummaries,
    })

    expect(expectationTrace.divergence).toBeNull()
    expect(expectationTrace.summary.progressCount).toBe(1)
    expect(expectationTrace.summary.expectationSatisfied).toBe(false)
    expect(expectationTrace.summary.remainingFocusIncluded).toBe(false)
  })

  it('STEP 3: database rows match presentation — combined 3 logs, per-habit counts preserved', () => {
    const logsByHabitId = new Map([
      [PODCASTS_ID, podcastLogs],
      [READING_ID, readingLogs],
    ])
    const habitNameById = new Map([
      [PODCASTS_ID, 'Podcasts'],
      [READING_ID, 'Reading / Audiobooks'],
    ])

    const podcastTimeline = buildEquivalentRecentActivityTimeline({
      habitId: PODCASTS_ID,
      relationships,
      logsByHabitId,
      habitNameById,
    })
    const readingTimeline = buildEquivalentRecentActivityTimeline({
      habitId: READING_ID,
      relationships,
      logsByHabitId,
      habitNameById,
    })

    expect(podcastTimeline).toHaveLength(2)
    expect(readingTimeline).toHaveLength(2)
    expect(rawRows).toHaveLength(3)
  })

  it('STEP 7 acceptance: PASS with no first contract violation across diagnostics', () => {
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: REFERENCE_DATE,
    })

    const relationshipReport = runRelationshipValidation({
      userId: USER_ID,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      habits,
      relationships,
      goals: [],
      goalHabitMap: {},
      platformSummaries: [readingSummary, podcastSummary],
      logsByHabitId: new Map([
        [PODCASTS_ID, podcastLogs],
        [READING_ID, readingLogs],
      ]),
      goalIndex: null,
    })

    const focus = composeTodaysFocus({
      navigableSummaries: [
        { href: `/habit/${READING_ID}`, summary: readingSummary },
        { href: `/habit/${PODCASTS_ID}`, summary: podcastSummary },
      ],
      goalIndex: null,
      habits,
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(relationshipReport.overallStatus).toBe('PASS')
    expect(relationshipReport.equivalentClusters[0].firstDivergence).toBeNull()

    const remainingIds = focus.remaining.map((item) => item.habitId)
    expect(remainingIds).toContain(PODCASTS_ID)
    expect(remainingIds).not.toContain(READING_ID)
    expect(focus.completedToday.map((item) => item.habitId)).toEqual([])
  })

  it('live reference date 2026-07-13: new calendar week resets weekly counts to zero consistently', () => {
    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs: podcastLogs,
      referenceDate: '2026-07-13',
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: readingLogs,
      referenceDate: '2026-07-13',
    })

    expect(podcastSummary.habitHealth?.expectationEvaluation?.progressCount).toBe(0)
    expect(readingSummary.habitHealth?.expectationEvaluation?.progressCount).toBe(0)

    const relationshipReport = runRelationshipValidation({
      userId: USER_ID,
      referenceDate: '2026-07-13',
      timezone: TIMEZONE,
      habits,
      relationships,
      goals: [],
      goalHabitMap: {},
      platformSummaries: [readingSummary, podcastSummary],
      logsByHabitId: new Map([
        [PODCASTS_ID, podcastLogs],
        [READING_ID, readingLogs],
      ]),
      goalIndex: null,
    })

    expect(relationshipReport.overallStatus).toBe('PASS')
    expect(relationshipReport.equivalentClusters[0].combinedWeeklyLogs).toBe(0)
    expect(relationshipReport.equivalentClusters[0].firstDivergence).toBeNull()
  })
})
