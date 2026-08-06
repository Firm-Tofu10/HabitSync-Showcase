import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { buildExpectationHealthInput } from '@/lib/health/build-expectation-health-input'
import { evaluateExpectationHealth } from '@/lib/health/expectation-health'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import {
  isHabitExpectationSatisfied,
  resolveHabitExpectationSatisfiedForMember,
} from '@/lib/presentation/expectation-satisfaction'

import { composeTodaysFocus } from './focus-engine'
import { traceExpectationPipeline } from '@/lib/debug/expectation-pipeline-trace'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'

function makePodcastsHabit(overrides: Partial<HabitRow> = {}): HabitRow {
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
    ...overrides,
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

/** Three sessions on one calendar day — the classic undercount if days are used instead of sessions. */
const THREE_SESSIONS_ONE_DAY = [
  buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
  buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
  buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
]

describe('Podcasts weekly satisfaction trace', () => {
  it('stage 1-4: database-shaped inputs produce satisfied expectation evaluation', () => {
    const habit = makePodcastsHabit()
    const logs = THREE_SESSIONS_ONE_DAY

    const resolvedExpectation = resolveHabitExpectation(habit.archetype_config, habit.name)
    expect(resolvedExpectation).toEqual({
      frequency: 'weekly',
      targetCount: 3,
      deliberatePractice: false,
      priority: 'low',
    })
    expect(logs).toHaveLength(3)

    const summary = buildCustomCheckoffPlatformSummary({ habit, logs, referenceDate: REFERENCE_DATE })
    const evaluation = summary.habitHealth?.expectationEvaluation

    expect(summary.habitConsistency?.activeDaysThisWeek).toBe(1)
    expect(evaluation).toMatchObject({
      state: 'satisfied',
      progressCount: 3,
      targetCount: 3,
      progressLabel: '3 / 3 sessions',
      useWeeklyCadence: true,
    })

    const healthInput = buildExpectationHealthInput({
      habitName: habit.name,
      archetypeId: 'custom',
      archetypeConfig: habit.archetype_config,
      referenceDate: REFERENCE_DATE,
      activeDaysThisWeek: summary.habitConsistency?.activeDaysThisWeek ?? 0,
      weekCount: evaluation?.progressCount,
    })

    const directEvaluation = evaluateExpectationHealth(
      healthInput,
      REFERENCE_DATE,
      'custom'
    )

    expect(directEvaluation.state).toBe('satisfied')
    expect(summary.habitHealth?.healthState).toBeDefined()
  })

  it('stage 5: focus excludes podcasts when 3/3 sessions on one day (no log today)', () => {
    const habit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs: THREE_SESSIONS_ONE_DAY,
      referenceDate: REFERENCE_DATE,
    })

    const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
    const satisfied = isHabitExpectationSatisfied(summary, REFERENCE_DATE, { expectation })

    expect(satisfied).toBe(true)
    expect(
      resolveHabitExpectationSatisfiedForMember({
        platformSummary: summary,
        habitName: habit.name,
        archetypeConfig: habit.archetype_config,
        referenceDate: REFERENCE_DATE,
      })
    ).toBe(true)

    const focus = composeTodaysFocus({
      navigableSummaries: [{ href: '/habit/podcasts', summary }],
      goalIndex: null,
      habits: [habit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
    expect(focus.needsPlanningNextPeriod.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('stage 5: equivalent reading is suppressed when podcasts satisfies weekly 3/3', () => {
    const podcastsHabit = makePodcastsHabit()
    const readingHabit = makeReadingHabit()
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

    const focus = composeTodaysFocus({
      navigableSummaries: [
        { href: '/habit/reading', summary: readingSummary },
        { href: '/habit/podcasts', summary: podcastSummary },
      ],
      goalIndex: null,
      habits: [readingHabit, podcastsHabit],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    // C7 Stage 3B: without AF enrichment, weekly session target ≠ Habit Day RE complete.
    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('pipeline trace reports remaining-focus divergence for weekly 3/3 until AF/period RE lands', () => {
    const habit = makePodcastsHabit()
    const readingHabit = makeReadingHabit()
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

    const report = traceExpectationPipeline({
      habit,
      logs: THREE_SESSIONS_ONE_DAY,
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
      habits: [habit, readingHabit],
      relationships,
    })

    expect(report.divergence).not.toBeNull()
    expect(report.divergence?.field).toBe('remainingFocusIncluded')
    expect(report.summary.weekSessionCount).toBe(3)
    expect(report.summary.progressCount).toBe(3)
    expect(report.summary.expectationSatisfied).toBe(true)
    expect(report.summary.remainingFocusIncluded).toBe(true)

    const focus = composeTodaysFocus({
      navigableSummaries: [
        { href: '/habit/reading', summary: buildCustomCheckoffPlatformSummary({ habit: readingHabit, logs: [], referenceDate: REFERENCE_DATE }) },
        { href: '/habit/podcasts', summary: buildCustomCheckoffPlatformSummary({ habit, logs: THREE_SESSIONS_ONE_DAY, referenceDate: REFERENCE_DATE }) },
      ],
      goalIndex: null,
      habits: [readingHabit, habit],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })

  it('pipeline trace stops at presentation when evaluation undercounts sessions', () => {
    const habit = makePodcastsHabit()
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs: THREE_SESSIONS_ONE_DAY,
      referenceDate: REFERENCE_DATE,
    })

    expect(summary.habitHealth?.expectationEvaluation?.progressCount).toBe(3)

    const undercountedEvaluation = {
      ...summary.habitHealth!.expectationEvaluation!,
      state: 'healthy_progress' as const,
      progressCount: 1,
      progressLabel: '1 / 3 sessions',
    }

    const brokenSummary = {
      ...summary,
      habitHealth: {
        ...summary.habitHealth!,
        expectationEvaluation: undercountedEvaluation,
      },
    }

    const expectation = resolveHabitExpectation(habit.archetype_config, habit.name)
    expect(isHabitExpectationSatisfied(brokenSummary, REFERENCE_DATE, { expectation })).toBe(false)

    const focus = composeTodaysFocus({
      navigableSummaries: [{ href: '/habit/podcasts', summary: brokenSummary }],
      goalIndex: null,
      habits: [habit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: 'America/Denver',
    })

    expect(focus.remaining.map((item) => item.habitId)).toContain('podcasts')
    expect(focus.completedToday.map((item) => item.habitId)).not.toContain('podcasts')
  })
})
