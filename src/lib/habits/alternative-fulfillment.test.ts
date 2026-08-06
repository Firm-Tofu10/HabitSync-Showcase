import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import type { CapacityEvent } from '@/lib/capacity/capacity-event-types'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import {
  detectAlternativeFulfillmentCycles,
  resolveAlternativeFulfillmentPooledDateKeys,
  resolveAlternativeFulfillmentProgress,
  validateAlternativeFulfillmentCluster,
} from '@/lib/habits/alternative-fulfillment'
import type { Database } from '@/lib/database.types'
import { composeTodaysFocus } from '@/lib/focus/focus-engine'
import { runRelationshipValidation } from '@/lib/relationship-validation'
import {
  formatAlternativeFulfillmentContributorsLabel,
  resolveAlternativeFulfillmentDashboardLine,
} from '@/lib/presentation/alternative-fulfillment-dashboard'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'
const USER_ID = 'user-1'

function makeWeeklySessionHabit(input: {
  id: string
  name: string
  targetCount?: number
  archetypeConfig?: HabitRow['archetype_config']
}): HabitRow {
  return {
    id: input.id,
    name: input.name,
    activity_archetype_id: 'custom',
    archetype_config:
      input.archetypeConfig ??
      ({
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
        habitExpectation: {
          frequency: 'weekly',
          targetCount: input.targetCount ?? 3,
          deliberatePractice: false,
          priority: 'low',
        },
      } as HabitRow['archetype_config']),
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
    user_id: USER_ID,
  } as HabitRow
}

function makeAltFulfillmentRelationships(
  leftId: string,
  rightId: string,
  mutual = true
): HabitRelationship[] {
  const relationships: HabitRelationship[] = [
    {
      id: 'alt-1',
      userId: USER_ID,
      sourceHabitId: leftId,
      targetHabitId: rightId,
      relationshipType: 'alternative_fulfillment',
      createdAt: '2026-07-01T00:00:00.000Z',
    },
  ]

  if (mutual) {
    relationships.push({
      id: 'alt-2',
      userId: USER_ID,
      sourceHabitId: rightId,
      targetHabitId: leftId,
      relationshipType: 'alternative_fulfillment',
      createdAt: '2026-07-01T00:00:00.000Z',
    })
  }

  return relationships
}

function buildEnrichedSummaries(input: {
  habits: HabitRow[]
  logsByHabitId: Map<string, ReturnType<typeof buildLogDisplayRecord>[]>
  relationships: HabitRelationship[]
}) {
  const summaries = input.habits.map((habit) =>
    buildCustomCheckoffPlatformSummary({
      habit,
      logs: input.logsByHabitId.get(habit.id) ?? [],
      referenceDate: REFERENCE_DATE,
    })
  )

  return enrichPlatformSummariesWithAlternativeFulfillment({
    summaries,
    habits: input.habits,
    relationships: input.relationships,
    logsByHabitId: input.logsByHabitId,
    referenceDate: REFERENCE_DATE,
  })
}

describe('alternative fulfillment resolver', () => {
  it('aggregates session expectations across cluster members', () => {
    const podcasts = makeWeeklySessionHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeWeeklySessionHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const logsByHabitId = new Map([
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-11' }),
        ],
      ],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' })]],
    ])

    const progress = resolveAlternativeFulfillmentProgress({
      clusterId: 'cluster-1',
      memberHabits: [podcasts, reading],
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    expect(progress).toMatchObject({
      clusterProgress: 3,
      targetProgress: 3,
      satisfied: true,
      aggregationType: 'sessions',
      contributors: [
        { habitId: 'podcasts', individualProgress: 2 },
        { habitId: 'reading', individualProgress: 1 },
      ],
    })
  })

  it('aggregates daily expectations as union of performed days', () => {
    const left = makeWeeklySessionHabit({
      id: 'left',
      name: 'Morning Walk',
      archetypeConfig: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
        habitExpectation: {
          frequency: 'daily',
          targetCount: 5,
          deliberatePractice: false,
          priority: 'low',
        },
      },
    })
    const right = makeWeeklySessionHabit({
      id: 'right',
      name: 'Evening Walk',
      archetypeConfig: left.archetype_config,
    })

    const logsByHabitId = new Map([
      ['left', [buildLogDisplayRecord({ logId: 'l1', date: '2026-07-10' })]],
      ['right', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-11' })]],
    ])

    const progress = resolveAlternativeFulfillmentProgress({
      clusterId: 'cluster-daily',
      memberHabits: [left, right],
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    expect(progress?.aggregationType).toBe('days')
    expect(progress?.clusterProgress).toBe(2)
  })

  it('rejects mixed expectation types within a cluster', () => {
    const podcasts = makeWeeklySessionHabit({ id: 'podcasts', name: 'Podcasts', targetCount: 3 })
    const reading = makeWeeklySessionHabit({
      id: 'reading',
      name: 'Reading / Audiobooks',
      targetCount: 5,
    })

    const issues = validateAlternativeFulfillmentCluster({
      memberHabits: [podcasts, reading],
      relationships: makeAltFulfillmentRelationships('reading', 'podcasts'),
    })

    expect(issues.some((issue) => issue.code === 'mixed_expectation_types')).toBe(true)
  })

  it('rejects mixed cadence within a cluster', () => {
    const left = makeWeeklySessionHabit({ id: 'left', name: 'Running' })
    const right = makeWeeklySessionHabit({
      id: 'right',
      name: 'Cycling',
      archetypeConfig: {
        portfolioCadence: { preset: 'weekly', daysPerWeek: 3 },
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
      },
    })

    const issues = validateAlternativeFulfillmentCluster({
      memberHabits: [left, right],
      relationships: makeAltFulfillmentRelationships('left', 'right'),
    })

    expect(issues.some((issue) => issue.code === 'mixed_cadence')).toBe(true)
  })

  it('detects alternative fulfillment cycles', () => {
    const relationships: HabitRelationship[] = [
      {
        id: 'a-b',
        userId: USER_ID,
        sourceHabitId: 'a',
        targetHabitId: 'b',
        relationshipType: 'alternative_fulfillment',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'b-c',
        userId: USER_ID,
        sourceHabitId: 'b',
        targetHabitId: 'c',
        relationshipType: 'alternative_fulfillment',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'c-a',
        userId: USER_ID,
        sourceHabitId: 'c',
        targetHabitId: 'a',
        relationshipType: 'alternative_fulfillment',
        createdAt: '2026-07-01T00:00:00.000Z',
      },
    ]

    expect(detectAlternativeFulfillmentCycles(relationships).length).toBeGreaterThan(0)
  })

  it('does not treat mutual alternative fulfillment edges as a cycle', () => {
    const issues = detectAlternativeFulfillmentCycles(
      makeAltFulfillmentRelationships('reading', 'podcasts')
    )

    expect(issues).toHaveLength(0)
  })
})

describe('alternative fulfillment acceptance — Podcasts + Reading', () => {
  const podcasts = makeWeeklySessionHabit({ id: 'podcasts', name: 'Podcasts' })
  const reading = makeWeeklySessionHabit({ id: 'reading', name: 'Reading / Audiobooks' })
  const relationships = makeAltFulfillmentRelationships('reading', 'podcasts')
  const logsByHabitId = new Map([
    [
      'podcasts',
      [
        buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: 'p2', date: '2026-07-11' }),
      ],
    ],
    ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' })]],
  ])

  it('shares cluster satisfaction across members without Podcasts-specific code', () => {
    const enriched = buildEnrichedSummaries({ habits: [podcasts, reading], logsByHabitId, relationships })

    for (const summary of enriched) {
      expect(summary.alternativeFulfillment).toMatchObject({
        clusterProgress: 3,
        targetCount: 3,
        satisfied: true,
      })
      expect(summary.habitHealth?.expectationEvaluation?.state).toBe('satisfied')
      expect(summary.habitHealth?.expectationEvaluation?.progressCount).toBe(3)
    }
  })

  it('excludes both habits from Remaining Focus and shows one Completed Today card', () => {
    const enriched = buildEnrichedSummaries({ habits: [podcasts, reading], logsByHabitId, relationships })

    const focus = composeTodaysFocus({
      navigableSummaries: enriched.map((summary) => ({
        href: `/habit/${summary.habitId}`,
        summary,
      })),
      goalIndex: null,
      habits: [podcasts, reading],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(focus.remaining.map((item) => item.habitId)).not.toContain('podcasts')
    expect(focus.remaining.map((item) => item.habitId)).not.toContain('reading')
    expect(focus.completedToday).toHaveLength(1)
    expect(focus.completedToday[0]?.alternativeFulfillment).toMatchObject({
      clusterProgress: 3,
      targetCount: 3,
    })
  })

  it('preserves individual contributor counts for dashboard presentation', () => {
    const enriched = buildEnrichedSummaries({ habits: [podcasts, reading], logsByHabitId, relationships })
    const representative = enriched.find((summary) => summary.alternativeFulfillment?.isRepresentative)

    expect(representative).toBeDefined()
    expect(representative?.habitId).toBe('podcasts')
    expect(resolveAlternativeFulfillmentDashboardLine(representative!)).toContain('Completed via')
    expect(resolveAlternativeFulfillmentDashboardLine(representative!)).toContain('3 / 3 sessions')
    expect(
      formatAlternativeFulfillmentContributorsLabel(
        representative!.alternativeFulfillment!.contributors,
        'sessions'
      )
    ).toBe('Podcasts ×2, Reading / Audiobooks ×1')
  })

  it('selects the highest-contributing habit as the Completed Today representative', () => {
    const dailyPodcasts = makeWeeklySessionHabit({
      id: 'podcasts',
      name: 'Podcasts',
      targetCount: 1,
      archetypeConfig: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'low',
        },
      },
    })
    const dailyReading = makeWeeklySessionHabit({
      id: 'reading',
      name: 'Reading / Audiobooks',
      targetCount: 1,
      archetypeConfig: dailyPodcasts.archetype_config,
    })
    const readingOnlyLogs = new Map([
      ['podcasts', [] as ReturnType<typeof buildLogDisplayRecord>[]],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: REFERENCE_DATE })]],
    ])
    const enriched = buildEnrichedSummaries({
      habits: [dailyPodcasts, dailyReading],
      logsByHabitId: readingOnlyLogs,
      relationships,
    })

    const representative = enriched.find((summary) => summary.alternativeFulfillment?.isRepresentative)
    const focus = composeTodaysFocus({
      navigableSummaries: enriched.map((summary) => ({
        href: `/habit/${summary.habitId}`,
        summary,
      })),
      goalIndex: null,
      habits: [dailyPodcasts, dailyReading],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(representative?.habitId).toBe('reading')
    expect(representative?.alternativeFulfillment?.satisfied).toBe(true)
    expect(focus.completedToday).toHaveLength(1)
    expect(focus.completedToday[0]?.habitId).toBe('reading')
    expect(resolveAlternativeFulfillmentDashboardLine(representative!)).toContain(
      'Completed via Reading / Audiobooks'
    )
  })

  it('uses alphabetical name only when contribution is tied', () => {
    const tiedLogs = new Map([
      ['podcasts', [buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' })]],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-11' })]],
    ])
    const enriched = buildEnrichedSummaries({
      habits: [podcasts, reading],
      logsByHabitId: tiedLogs,
      relationships,
    })
    const representative = enriched.find((summary) => summary.alternativeFulfillment?.isRepresentative)

    expect(representative?.habitId).toBe('podcasts')
  })

  it('passes relationship validation when enrichment is applied', () => {
    const enriched = buildEnrichedSummaries({ habits: [podcasts, reading], logsByHabitId, relationships })

    const report = runRelationshipValidation({
      userId: USER_ID,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      habits: [podcasts, reading],
      relationships,
      goals: [],
      goalHabitMap: {},
      platformSummaries: enriched,
      logsByHabitId,
      goalIndex: null,
    })

    expect(report.overallStatus).toBe('PASS')
    expect(report.alternativeFulfillmentClusters).toHaveLength(1)
    expect(report.alternativeFulfillmentClusters[0]?.satisfied).toBe(true)
  })
})

describe('alternative fulfillment — Running + Cycling', () => {
  it('pools session progress for endurance alternatives', () => {
    const running = makeWeeklySessionHabit({ id: 'running', name: 'Running' })
    const cycling = makeWeeklySessionHabit({ id: 'cycling', name: 'Cycling' })
    const relationships = makeAltFulfillmentRelationships('running', 'cycling')
    const logsByHabitId = new Map([
      ['running', [buildLogDisplayRecord({ logId: 'run-1', date: '2026-07-10' })]],
      [
        'cycling',
        [
          buildLogDisplayRecord({ logId: 'cyc-1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'cyc-2', date: '2026-07-11' }),
        ],
      ],
    ])

    const enriched = buildEnrichedSummaries({
      habits: [running, cycling],
      logsByHabitId,
      relationships,
    })

    expect(enriched.every((summary) => summary.alternativeFulfillment?.satisfied)).toBe(true)
    expect(enriched[0]?.alternativeFulfillment?.clusterProgress).toBe(3)
  })
})

function makeDailyHabit(input: { id: string; name: string }): HabitRow {
  return makeWeeklySessionHabit({
    id: input.id,
    name: input.name,
    archetypeConfig: {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'low',
      },
    },
  })
}

function makePauseEvent(overrides: Partial<CapacityEvent> = {}): CapacityEvent {
  return {
    id: 'vacation-1',
    userId: USER_ID,
    type: 'vacation',
    title: 'Vacation',
    startDate: '2026-07-11',
    endDate: '2026-07-11',
    status: 'active',
    expectationStrategy: 'pause',
    affectedHabitIds: [],
    affectedGoalIds: [],
    activeHabitIds: [],
    optionalHabitIds: [],
    createdAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('alternative fulfillment composition — canonical Streak pooling (Contract C8/C9)', () => {
  it('resolveAlternativeFulfillmentPooledDateKeys unions successful evidence dates across members', () => {
    const podcasts = makeDailyHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeDailyHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const logsByHabitId = new Map([
      ['podcasts', [buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' })]],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-11' })]],
    ])

    const pooled = resolveAlternativeFulfillmentPooledDateKeys({
      memberHabits: [podcasts, reading],
      logsByHabitId,
    })

    expect(pooled).toEqual(['2026-07-10', '2026-07-11'])
  })

  it('recomputes each member canonical Streak from pooled evidence rather than individual evidence', () => {
    const podcasts = makeDailyHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeDailyHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const relationships = makeAltFulfillmentRelationships('podcasts', 'reading')
    // Neither habit alone has 3 consecutive days of evidence, but the union does.
    const logsByHabitId = new Map([
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-12' }),
        ],
      ],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-11' })]],
    ])

    const summaries = [podcasts, reading].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )

    // Sanity check: engine independently evaluated (pre-composition), each member
    // only sees its own evidence and cannot reach a 3-day canonical streak alone.
    expect(summaries[0]?.habitConsistency.consistencyStreak?.currentStreak).toBeLessThan(3)
    expect(summaries[1]?.habitConsistency.consistencyStreak?.currentStreak).toBeLessThan(3)

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    for (const summary of enriched) {
      expect(summary.habitConsistency.consistencyStreak).toMatchObject({
        currentStreak: 3,
        longestStreak: 3,
        currentWindowSatisfied: true,
      })
    }
  })

  it('attaches shared-streak contribution breakdown without changing per-habit Active Streak', () => {
    const podcasts = makeDailyHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeDailyHabit({ id: 'reading', name: 'Reading' })
    const relationships = makeAltFulfillmentRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      [
        'reading',
        [
          buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'r2', date: '2026-07-11' }),
        ],
      ],
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-11' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-12' }),
        ],
      ],
    ])

    const summaries = [podcasts, reading].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )
    const activeBefore = new Map(
      summaries.map((summary) => [summary.habitId, summary.habitConsistency.currentStreak])
    )

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    for (const summary of enriched) {
      expect(summary.habitConsistency.currentStreak).toBe(activeBefore.get(summary.habitId))
      const contribution = summary.alternativeFulfillment?.streakContribution
      expect(contribution).toBeDefined()
      expect(contribution!.periodUnit).toBe('day')
      expect(contribution!.activityUnit).toBe('day')
      expect(contribution!.sharedStreakDays).toBe(3)
      // Composition: Reading days 10+11, Podcasts days 11+12 → 2 + 2 activity days.
      expect(contribution!.rows.find((row) => row.label === 'Reading')?.days).toBe(2)
      expect(contribution!.rows.find((row) => row.label === 'Podcasts')?.days).toBe(2)
      expect(contribution!.rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
      expect(contribution!.rows.some((row) => row.label === 'Both')).toBe(false)
    }
  })

  it('attaches session-aggregation streak contribution for weekly AF clusters', () => {
    const podcasts = makeWeeklySessionHabit({ id: 'podcasts', name: 'Podcasts', targetCount: 3 })
    const reading = makeWeeklySessionHabit({
      id: 'reading',
      name: 'Reading / Audiobooks',
      targetCount: 3,
    })
    const relationships = makeAltFulfillmentRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      [
        'reading',
        [
          buildLogDisplayRecord({ logId: 'r1', date: '2026-06-22' }),
          buildLogDisplayRecord({ logId: 'r2', date: '2026-06-23' }),
          buildLogDisplayRecord({ logId: 'r3', date: '2026-06-29' }),
          buildLogDisplayRecord({ logId: 'r4', date: '2026-06-30' }),
          buildLogDisplayRecord({ logId: 'r5', date: '2026-07-01' }),
        ],
      ],
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-06-24' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-06' }),
          buildLogDisplayRecord({ logId: 'p3', date: '2026-07-07' }),
          buildLogDisplayRecord({ logId: 'p4', date: '2026-07-08' }),
        ],
      ],
    ])

    const summaries = [podcasts, reading].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: '2026-07-08',
      })
    )

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading],
      relationships,
      logsByHabitId,
      referenceDate: '2026-07-08',
    })

    for (const summary of enriched) {
      expect(summary.alternativeFulfillment?.aggregationType).toBe('sessions')
      const contribution = summary.alternativeFulfillment?.streakContribution
      expect(contribution).toBeDefined()
      expect(contribution!.periodUnit).toBe('week')
      expect(contribution!.activityUnit).toBe('session')
      expect(contribution!.sharedStreakDays).toBe(3)
      expect(contribution!.rows.find((row) => row.label === 'Reading / Audiobooks')?.days).toBe(5)
      expect(contribution!.rows.find((row) => row.label === 'Podcasts')?.days).toBe(4)
      expect(contribution!.rows.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
      expect(contribution!.rows.some((row) => row.label === 'Both')).toBe(false)
    }
  })

  it('keeps the pooled canonical Streak vacation-transparent when a capacity context is supplied', () => {
    const podcasts = makeDailyHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeDailyHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const relationships = makeAltFulfillmentRelationships('podcasts', 'reading')
    // No one logs on 2026-07-11 — a portfolio-wide pause covers exactly that gap day.
    const logsByHabitId = new Map([
      ['podcasts', [buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' })]],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-12' })]],
    ])
    const capacity: CapacityContext = {
      referenceDate: REFERENCE_DATE,
      events: [makePauseEvent()],
      habitGoalMap: {},
    }

    const summaries = [podcasts, reading].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
      capacity,
    })

    for (const summary of enriched) {
      expect(summary.habitConsistency.consistencyStreak).toMatchObject({
        currentStreak: 2,
        vacationWindowsExcluded: 1,
      })
    }
  })

  it('does not pool sessions/minutes aggregation clusters — documented gap, not silent divergence', () => {
    const podcasts = makeWeeklySessionHabit({ id: 'podcasts', name: 'Podcasts' })
    const reading = makeWeeklySessionHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const relationships = makeAltFulfillmentRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-11' }),
        ],
      ],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' })]],
    ])

    const summaries = [podcasts, reading].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )
    const preEnrichmentStreaks = summaries.map(
      (summary) => summary.habitConsistency.consistencyStreak
    )

    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    enriched.forEach((summary, index) => {
      expect(summary.habitConsistency.consistencyStreak).toEqual(preEnrichmentStreaks[index])
      expect(summary.alternativeFulfillment?.aggregationType).toBe('sessions')
    })
  })
})
