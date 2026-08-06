import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import { composeGoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import type { Goal } from '@/lib/goals/types'

import {
  buildRelationshipGraphSummary,
  formatRelationshipValidationReport,
  resolveOverallStatus,
  runRelationshipValidation,
  type RelationshipValidationInput,
} from '@/lib/relationship-validation'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'
const USER_ID = 'user-1'

function makeHabit(input: {
  id: string
  name: string
  archetypeConfig?: HabitRow['archetype_config']
  isActive?: boolean
}): HabitRow {
  return {
    id: input.id,
    name: input.name,
    activity_archetype_id: 'custom',
    archetype_config: input.archetypeConfig ?? {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      },
    },
    is_active: input.isActive ?? true,
    created_at: '2026-01-01T00:00:00.000Z',
    user_id: USER_ID,
    description: null,
    display_order: 0,
    goal_id: null,
    updated_at: '2026-01-01T00:00:00.000Z',
  } as HabitRow
}

function makeEquivalentRelationship(
  id: string,
  sourceHabitId: string,
  targetHabitId: string
): HabitRelationship {
  return {
    id,
    userId: USER_ID,
    sourceHabitId,
    targetHabitId,
    relationshipType: 'equivalent',
    createdAt: '2026-07-01T00:00:00.000Z',
  }
}

function makeReplacesRelationship(
  id: string,
  sourceHabitId: string,
  targetHabitId: string
): HabitRelationship {
  return {
    id,
    userId: USER_ID,
    sourceHabitId,
    targetHabitId,
    relationshipType: 'replaces',
    createdAt: '2026-07-01T00:00:00.000Z',
  }
}

function buildValidationInput(
  overrides: Partial<RelationshipValidationInput> = {}
): RelationshipValidationInput {
  return {
    userId: USER_ID,
    referenceDate: REFERENCE_DATE,
    timezone: TIMEZONE,
    habits: [],
    relationships: [],
    goals: [],
    goalHabitMap: {},
    platformSummaries: [],
    logsByHabitId: new Map(),
    goalIndex: null,
    ...overrides,
  }
}

describe('relationship graph validation', () => {
  it('flags duplicate equivalent rows', () => {
    const habits = [
      makeHabit({ id: 'reading', name: 'Reading / Audiobooks' }),
      makeHabit({ id: 'podcasts', name: 'Podcasts' }),
    ]

    const relationships = [
      makeEquivalentRelationship('rel-1', 'reading', 'podcasts'),
      makeEquivalentRelationship('rel-2', 'reading', 'podcasts'),
    ]

    const { issues } = buildRelationshipGraphSummary({ habits, relationships })

    expect(issues.some((issue) => issue.code === 'duplicate_equivalent_edge')).toBe(true)
    expect(resolveOverallStatus(issues)).toBe('WARNING')
  })

  it('flags missing reverse equivalent edge', () => {
    const habits = [
      makeHabit({ id: 'reading', name: 'Reading / Audiobooks' }),
      makeHabit({ id: 'podcasts', name: 'Podcasts' }),
    ]

    const relationships = [makeEquivalentRelationship('rel-1', 'reading', 'podcasts')]

    const { issues } = buildRelationshipGraphSummary({ habits, relationships })

    expect(issues.some((issue) => issue.code === 'missing_reverse_equivalent')).toBe(true)
  })

  it('flags replaces cycle', () => {
    const habits = [
      makeHabit({ id: 'a', name: 'Habit A' }),
      makeHabit({ id: 'b', name: 'Habit B' }),
      makeHabit({ id: 'c', name: 'Habit C' }),
    ]

    const relationships = [
      makeReplacesRelationship('rel-1', 'a', 'b'),
      makeReplacesRelationship('rel-2', 'b', 'c'),
      makeReplacesRelationship('rel-3', 'c', 'a'),
    ]

    const { issues } = buildRelationshipGraphSummary({ habits, relationships })

    expect(issues.some((issue) => issue.code === 'replaces_cycle')).toBe(true)
    expect(resolveOverallStatus(issues)).toBe('FAIL')
  })

  it('flags orphan relationship references', () => {
    const habits = [makeHabit({ id: 'reading', name: 'Reading / Audiobooks' })]

    const relationships = [makeEquivalentRelationship('rel-1', 'reading', 'missing-habit')]

    const { issues } = buildRelationshipGraphSummary({ habits, relationships })

    expect(issues.some((issue) => issue.code === 'orphan_relationship_reference')).toBe(true)
    expect(resolveOverallStatus(issues)).toBe('FAIL')
  })
})

describe('runRelationshipValidation', () => {
  it('passes for a valid equivalent cluster with consistent propagation', () => {
    const podcastsHabit = makeHabit({ id: 'podcasts', name: 'Podcasts' })
    const readingHabit = makeHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
    ]

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs,
      referenceDate: REFERENCE_DATE,
    })
    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })

    const relationships = [
      makeEquivalentRelationship('rel-1', 'reading', 'podcasts'),
      makeEquivalentRelationship('rel-2', 'podcasts', 'reading'),
    ]

    const report = runRelationshipValidation(
      buildValidationInput({
        habits: [readingHabit, podcastsHabit],
        relationships,
        platformSummaries: [readingSummary, podcastSummary],
        logsByHabitId: new Map([
          ['podcasts', logs],
          ['reading', []],
        ]),
      })
    )

    expect(report.overallStatus).toBe('PASS')
    expect(report.equivalentClusters).toHaveLength(1)

    const cluster = report.equivalentClusters[0]
    expect(cluster.memberHabitNames).toEqual(['Podcasts', 'Reading / Audiobooks'])
    expect(cluster.directionality).toBe('bidirectional')
    expect(cluster.combinedWeeklyLogs).toBe(3)
    expect(cluster.firstDivergence).toBeNull()

    const podcastsMember = cluster.members.find((member) => member.habitId === 'podcasts')
    const readingMember = cluster.members.find((member) => member.habitId === 'reading')

    expect(podcastsMember?.weeklyLogCount).toBe(3)
    expect(readingMember?.weeklyLogCount).toBe(0)
    expect(podcastsMember?.expectationSatisfied).toBe(true)
    expect(readingMember?.expectationSatisfied).toBe(false)
    // Stage 3B: weekly 3/3 is period satisfaction, not Habit Day Completed Today.
    // Equivalent does not share progress — Reading stays out of Remaining via planning/impossible.
    expect(podcastsMember?.focusCompletedToday).toBe(false)
    expect(podcastsMember?.focusRemaining).toBe(true)
    expect(readingMember?.focusRemaining).toBe(false)
  })

  it('Podcasts / Reading acceptance trace identifies expectation divergence when evaluation undercounts', () => {
    const podcastsHabit = makeHabit({ id: 'podcasts', name: 'Podcasts' })
    const readingHabit = makeHabit({ id: 'reading', name: 'Reading / Audiobooks' })
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
    ]

    const podcastSummary = buildCustomCheckoffPlatformSummary({
      habit: podcastsHabit,
      logs,
      referenceDate: REFERENCE_DATE,
    })

    const brokenSummary = {
      ...podcastSummary,
      habitHealth: {
        ...podcastSummary.habitHealth!,
        expectationEvaluation: {
          ...podcastSummary.habitHealth!.expectationEvaluation!,
          state: 'healthy_progress' as const,
          progressCount: 2,
          progressLabel: '2 / 3 sessions',
        },
      },
    }

    const readingSummary = buildCustomCheckoffPlatformSummary({
      habit: readingHabit,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })

    const relationships = [
      makeEquivalentRelationship('rel-1', 'reading', 'podcasts'),
      makeEquivalentRelationship('rel-2', 'podcasts', 'reading'),
    ]

    const report = runRelationshipValidation(
      buildValidationInput({
        habits: [readingHabit, podcastsHabit],
        relationships,
        platformSummaries: [readingSummary, brokenSummary],
        logsByHabitId: new Map([
          ['podcasts', logs],
          ['reading', []],
        ]),
      })
    )

    expect(report.overallStatus).toBe('FAIL')

    const cluster = report.equivalentClusters[0]
    expect(cluster.combinedWeeklyLogs).toBe(3)
    expect(cluster.members.find((member) => member.habitId === 'podcasts')?.progressCount).toBe(2)
    expect(cluster.firstDivergence).not.toBeNull()
    expect(cluster.firstDivergence?.module).toContain('checkoff-expectation-progress')

    const formatted = formatRelationshipValidationReport(report)
    expect(formatted).toContain('Equivalent Cluster')
    expect(formatted).toContain('Podcasts')
    expect(formatted).toContain('Reading / Audiobooks')
    expect(formatted).toContain('First divergence')
  })

  it('validates completion groups against member expectation satisfaction', () => {
    const dailyExpectation = {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'low',
      },
    }

    const habitA = makeHabit({ id: 'a', name: 'Habit A', archetypeConfig: dailyExpectation })
    const habitB = makeHabit({ id: 'b', name: 'Habit B', archetypeConfig: dailyExpectation })

    const summaryA = buildCustomCheckoffPlatformSummary({
      habit: habitA,
      logs: [buildLogDisplayRecord({ logId: '1', date: REFERENCE_DATE })],
      referenceDate: REFERENCE_DATE,
    })

    const summaryB = buildCustomCheckoffPlatformSummary({
      habit: habitB,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })

    const goal: Goal = {
      id: 'goal-1',
      userId: USER_ID,
      title: 'Test Goal',
      description: null,
      status: 'active',
      createdAt: '2026-01-01T00:00:00.000Z',
      completedAt: null,
      archivedAt: null,
      displayOrder: 0,
      config: {
        completionGroups: [
          {
            id: 'group-1',
            name: 'Either habit',
            memberHabitIds: ['a', 'b'],
            rule: 'complete_any_one',
          },
        ],
      },
    }

    const platformSummaries = [summaryA, summaryB]
    const goalIndex = composeGoalDashboardIndex({
      goals: [goal],
      habitRows: [habitA, habitB],
      habitGoalMap: { a: 'goal-1', b: 'goal-1' },
      platformSummaries,
      referenceDate: REFERENCE_DATE,
    })

    const report = runRelationshipValidation(
      buildValidationInput({
        habits: [habitA, habitB],
        goals: [goal],
        goalHabitMap: { a: 'goal-1', b: 'goal-1' },
        platformSummaries,
        logsByHabitId: new Map([
          ['a', [buildLogDisplayRecord({ logId: '1', date: REFERENCE_DATE })]],
          ['b', []],
        ]),
        goalIndex,
      })
    )

    expect(report.completionGroups).toHaveLength(1)
    expect(report.completionGroups[0].memberExpectationSatisfied.a).toBe(true)
    expect(report.completionGroups[0].satisfiedToday).toBe(true)
    expect(report.completionGroups[0].firstDivergence).toBeNull()
  })

  it('validates portfolio replacements', () => {
    const oldHabit = makeHabit({ id: 'old', name: 'Old Habit', isActive: false })
    const newHabit = makeHabit({ id: 'new', name: 'New Habit' })

    const relationships = [makeReplacesRelationship('rel-1', 'old', 'new')]

    const report = runRelationshipValidation(
      buildValidationInput({
        habits: [oldHabit, newHabit],
        relationships,
      })
    )

    expect(report.portfolioReplacements).toHaveLength(1)
    expect(report.portfolioReplacements[0].sourceHabitName).toBe('Old Habit')
    expect(report.portfolioReplacements[0].targetHabitName).toBe('New Habit')
    expect(report.issues.some((issue) => issue.code === 'replacement_source_retired')).toBe(true)
    expect(report.overallStatus).toBe('WARNING')
  })

  it('flags duplicate replacement targets', () => {
    const habits = [
      makeHabit({ id: 'old-a', name: 'Old A' }),
      makeHabit({ id: 'old-b', name: 'Old B' }),
      makeHabit({ id: 'new', name: 'New Habit' }),
    ]

    const relationships = [
      makeReplacesRelationship('rel-1', 'old-a', 'new'),
      makeReplacesRelationship('rel-2', 'old-b', 'new'),
    ]

    const report = runRelationshipValidation(buildValidationInput({ habits, relationships }))

    expect(report.issues.some((issue) => issue.code === 'duplicate_replacement_target')).toBe(true)
  })
})
