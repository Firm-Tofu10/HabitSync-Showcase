import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { createInMemoryHabitRelationshipRepository } from '@/lib/habits/habit-relationship-repository'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import { mapHabitRelationshipRowToDomain } from '@/lib/habits/habit-relationship-persistence'
import type { Database } from '@/lib/database.types'
import { assembleDashboardFocusPipeline } from '@/lib/presentation/dashboard-focus-pipeline'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'
const USER_ID = 'user-runtime-adoption'

function makeHabit(id: string, name: string): HabitRow {
  return {
    id,
    name,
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
    user_id: USER_ID,
  } as HabitRow
}

describe('alternative fulfillment runtime adoption regression', () => {
  it('flows database → repository → health → focus → dashboard without interruption', async () => {
    const podcasts = makeHabit('podcasts', 'Podcasts')
    const reading = makeHabit('reading', 'Reading / Audiobooks')
    const habits = [podcasts, reading]

    const databaseRows = [
      {
        id: 'db-equiv-1',
        user_id: USER_ID,
        source_habit_id: 'reading',
        target_habit_id: 'podcasts',
        relationship_type: 'equivalent',
        created_at: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'db-equiv-2',
        user_id: USER_ID,
        source_habit_id: 'podcasts',
        target_habit_id: 'reading',
        relationship_type: 'equivalent',
        created_at: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'db-alt-1',
        user_id: USER_ID,
        source_habit_id: 'reading',
        target_habit_id: 'podcasts',
        relationship_type: 'alternative_fulfillment',
        created_at: '2026-07-01T00:00:00.000Z',
      },
      {
        id: 'db-alt-2',
        user_id: USER_ID,
        source_habit_id: 'podcasts',
        target_habit_id: 'reading',
        relationship_type: 'alternative_fulfillment',
        created_at: '2026-07-01T00:00:00.000Z',
      },
    ] as Database['public']['Tables']['habit_relationships']['Row'][]

    const databaseRelationships = databaseRows.map((row) => mapHabitRelationshipRowToDomain(row))

    expect(databaseRelationships.map((relationship) => relationship.relationshipType).sort()).toEqual(
      ['alternative_fulfillment', 'alternative_fulfillment', 'equivalent', 'equivalent']
    )

    const repository = createInMemoryHabitRelationshipRepository()
    for (const relationship of databaseRelationships) {
      await repository.create({
        userId: relationship.userId,
        sourceHabitId: relationship.sourceHabitId,
        targetHabitId: relationship.targetHabitId,
        relationshipType: relationship.relationshipType,
      })
    }

    const repositoryRelationships = await repository.listForUser(USER_ID)

    expect(
      repositoryRelationships.filter(
        (relationship) => relationship.relationshipType === 'alternative_fulfillment'
      )
    ).toHaveLength(2)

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

    const summaries = habits.map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )

    const enrichedSummaries = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits,
      relationships: repositoryRelationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    for (const summary of enrichedSummaries) {
      expect(summary.alternativeFulfillment?.satisfied).toBe(true)
      expect(summary.alternativeFulfillment?.clusterProgress).toBe(3)
      expect(summary.habitHealth?.expectationEvaluation?.state).toBe('satisfied')
    }

    const focusPipeline = assembleDashboardFocusPipeline({
      summaries: enrichedSummaries,
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships: repositoryRelationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(focusPipeline.todaysFocusPresentation.remaining.map((item) => item.habitId)).toEqual([])
    expect(focusPipeline.todaysFocusPresentation.completedToday).toHaveLength(1)
    expect(
      focusPipeline.todaysFocusPresentation.completedToday[0]?.alternativeFulfillment?.clusterProgress
    ).toBe(3)
  })

  /**
   * Live snapshot — verified via Supabase MCP on 2026-07-13 (post Sprint 3M DB repair).
   * Database rows include equivalent + alternative_fulfillment for Podcasts / Reading.
   */
  it('live snapshot: database rows → repository → health → focus → dashboard PASS', async () => {
    const USER_ID = '6739095e-55bf-46fa-9fa6-69e08948eb0d'
    const PODCASTS_ID = 'ee7be714-376a-44fa-ab0f-dc78fa9a1e60'
    const READING_ID = '908b1275-2981-44ea-815b-91e37bcb0f95'
    const REFERENCE_DATE = '2026-07-12'

    const habits = [
      makeHabit(PODCASTS_ID, 'Podcasts'),
      makeHabit(READING_ID, 'Reading / Audiobooks'),
    ]

    const databaseRows = [
      {
        id: 'a60745c2-0de2-43cc-9d65-83c9e85c766a',
        user_id: USER_ID,
        source_habit_id: PODCASTS_ID,
        target_habit_id: READING_ID,
        relationship_type: 'equivalent',
        created_at: '2026-07-13T00:44:11.658Z',
      },
      {
        id: '3297fb0f-a96b-4e23-bb2f-e8d69a378ce5',
        user_id: USER_ID,
        source_habit_id: READING_ID,
        target_habit_id: PODCASTS_ID,
        relationship_type: 'equivalent',
        created_at: '2026-07-13T00:44:11.999Z',
      },
      {
        id: 'a4944b61-7df1-43a5-ba3f-af01a96ae44d',
        user_id: USER_ID,
        source_habit_id: READING_ID,
        target_habit_id: PODCASTS_ID,
        relationship_type: 'alternative_fulfillment',
        created_at: '2026-07-13T07:18:00.000Z',
      },
      {
        id: '9df25528-e460-4700-83c4-ed73f715a4e9',
        user_id: USER_ID,
        source_habit_id: PODCASTS_ID,
        target_habit_id: READING_ID,
        relationship_type: 'alternative_fulfillment',
        created_at: '2026-07-13T07:18:00.000Z',
      },
    ] as Database['public']['Tables']['habit_relationships']['Row'][]

    const databaseRelationships = databaseRows.map((row) => mapHabitRelationshipRowToDomain(row))
    expect(databaseRelationships.map((relationship) => relationship.relationshipType).sort()).toEqual(
      ['alternative_fulfillment', 'alternative_fulfillment', 'equivalent', 'equivalent']
    )

    const repository = createInMemoryHabitRelationshipRepository()
    for (const relationship of databaseRelationships) {
      await repository.create({
        userId: relationship.userId,
        sourceHabitId: relationship.sourceHabitId,
        targetHabitId: relationship.targetHabitId,
        relationshipType: relationship.relationshipType,
      })
    }

    const repositoryRelationships = await repository.listForUser(USER_ID)
    expect(
      repositoryRelationships.filter(
        (relationship) => relationship.relationshipType === 'alternative_fulfillment'
      )
    ).toHaveLength(2)

    const logsByHabitId = new Map([
      [
        PODCASTS_ID,
        [
          buildLogDisplayRecord({ logId: '9257b7ce', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: '03baa965', date: '2026-07-07' }),
        ],
      ],
      [READING_ID, [buildLogDisplayRecord({ logId: 'c6e841e9', date: '2026-07-07' })]],
    ])

    const summaries = habits.map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )

    const enrichedSummaries = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits,
      relationships: repositoryRelationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })

    expect(enrichedSummaries.every((summary) => summary.alternativeFulfillment?.satisfied)).toBe(
      true
    )
    expect(enrichedSummaries[0]?.alternativeFulfillment?.clusterProgress).toBe(3)

    const focusPipeline = assembleDashboardFocusPipeline({
      summaries: enrichedSummaries,
      habits,
      activeHabits: habits,
      goalIndex: null,
      relationships: repositoryRelationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(focusPipeline.todaysFocusPresentation.remaining.map((item) => item.habitId)).toEqual([])
    expect(focusPipeline.todaysFocusPresentation.completedToday).toHaveLength(1)
  })
})
