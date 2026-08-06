import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import type { Database } from '@/lib/database.types'
import type { FocusRecommendation } from '@/lib/focus'
import { composeTodaysFocus } from '@/lib/focus/focus-engine'
import {
  filterRemainingFocusQueueByPartitionIds,
  presentAlreadySatisfiedFocusPartition,
} from './already-satisfied-focus'
import { buildRemainingFocusQueue } from './remaining-focus-pages'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'
const USER_ID = 'user-1'

function makeWeeklyHabit(id: string, name: string, targetCount = 3): HabitRow {
  return {
    id,
    name,
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      habitExpectation: {
        frequency: 'weekly',
        targetCount,
        deliberatePractice: false,
        priority: 'low',
      },
    },
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
    user_id: USER_ID,
  } as HabitRow
}

function makeDailyHabit(id: string, name: string): HabitRow {
  return {
    id,
    name,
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
    user_id: USER_ID,
  } as HabitRow
}

function altRelationships(leftId: string, rightId: string): HabitRelationship[] {
  return [
    {
      id: 'alt-1',
      userId: USER_ID,
      sourceHabitId: leftId,
      targetHabitId: rightId,
      relationshipType: 'alternative_fulfillment',
      createdAt: '2026-07-01T00:00:00.000Z',
    },
    {
      id: 'alt-2',
      userId: USER_ID,
      sourceHabitId: rightId,
      targetHabitId: leftId,
      relationshipType: 'alternative_fulfillment',
      createdAt: '2026-07-01T00:00:00.000Z',
    },
  ]
}

describe('presentAlreadySatisfiedFocusPartition', () => {
  it('moves AF-satisfied habits without today activity into Already Satisfied', () => {
    const podcasts = makeWeeklyHabit('podcasts', 'Podcasts')
    const reading = makeWeeklyHabit('reading', 'Reading / Audiobooks')
    const sql = makeDailyHabit('sql', 'SQL')
    const relationships = altRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-11' }),
        ],
      ],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' })]],
      ['sql', [] as ReturnType<typeof buildLogDisplayRecord>[]],
    ])

    const summaries = [podcasts, reading, sql].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )
    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading, sql],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })
    const navigableSummaries = enriched.map((summary) => ({
      href: `/habit/${summary.habitId}`,
      summary,
    }))
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [podcasts, reading, sql],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
    })

    expect(partition.remainingIds.has('sql')).toBe(true)
    expect(partition.alreadySatisfied.map((item) => item.habitId).sort()).toEqual([
      'podcasts',
      'reading',
    ])
    expect(partition.completedToday.map((item) => item.habitId)).toEqual([])
    expect(
      new Set([
        ...partition.alreadySatisfied.map((item) => item.habitId),
        ...partition.completedToday.map((item) => item.habitId),
        ...partition.remainingIds,
      ]).size
    ).toBe(
      partition.alreadySatisfied.length +
        partition.completedToday.length +
        partition.remainingIds.size
    )
  })

  it('keeps today-logged AF habits in Completed Today, sibling in Already Satisfied', () => {
    const podcasts = makeWeeklyHabit('podcasts', 'Podcasts', 1)
    const reading = makeWeeklyHabit('reading', 'Reading / Audiobooks', 1)
    const relationships = altRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      ['podcasts', [] as ReturnType<typeof buildLogDisplayRecord>[]],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: REFERENCE_DATE })]],
    ])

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
    })
    const navigableSummaries = enriched.map((summary) => ({
      href: `/habit/${summary.habitId}`,
      summary,
    }))
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [podcasts, reading],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
    })

    expect(partition.completedToday.map((item) => item.habitId)).toEqual(['reading'])
    expect(partition.alreadySatisfied.map((item) => item.habitId)).toEqual(['podcasts'])
    expect(partition.remainingIds.size).toBe(0)
  })

  it('returns an empty Already Satisfied list when nothing qualifies', () => {
    const sql = makeDailyHabit('sql', 'SQL')
    const summary = buildCustomCheckoffPlatformSummary({
      habit: sql,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })
    const navigableSummaries = [{ href: '/habit/sql', summary }]
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [sql],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
    })

    expect(partition.alreadySatisfied).toEqual([])
    expect(partition.remainingIds.has('sql')).toBe(true)
  })

  it('surfaces vacation Optional habits in Optional without Remaining Focus', () => {
    const aim = makeDailyHabit('aim', 'Aim Training')
    const summary = buildCustomCheckoffPlatformSummary({
      habit: aim,
      logs: [],
      referenceDate: REFERENCE_DATE,
    })
    const vacationOptionalNavigable = [{ href: '/habit/aim', summary }]
    const presentation = composeTodaysFocus({
      navigableSummaries: [],
      goalIndex: null,
      habits: [aim],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries: [],
      referenceDate: REFERENCE_DATE,
      vacationOptionalNavigable,
    })

    expect(partition.remainingIds.has('aim')).toBe(false)
    expect(partition.alreadySatisfied.map((item) => item.habitId)).toEqual(['aim'])
    expect(partition.alreadySatisfied[0]?.recommendation).toBe(
      'Expectations paused — streak preserved'
    )
    expect(partition.completedToday).toEqual([])
  })

  it('moves vacation Optional into Completed Today when logged', () => {
    const aim = makeDailyHabit('aim', 'Aim Training')
    const summary = buildCustomCheckoffPlatformSummary({
      habit: aim,
      logs: [buildLogDisplayRecord({ logId: 'a1', date: REFERENCE_DATE })],
      referenceDate: REFERENCE_DATE,
    })
    const vacationOptionalNavigable = [{ href: '/habit/aim', summary }]
    const presentation = composeTodaysFocus({
      navigableSummaries: [],
      goalIndex: null,
      habits: [aim],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries: [],
      referenceDate: REFERENCE_DATE,
      vacationOptionalNavigable,
    })

    expect(partition.alreadySatisfied).toEqual([])
    expect(partition.completedToday.map((item) => item.habitId)).toEqual(['aim'])
  })

  it('filters Focus remaining queue by remainingIds so Optional habits are not double-listed', () => {
    const podcasts = makeWeeklyHabit('podcasts', 'Podcasts')
    const reading = makeWeeklyHabit('reading', 'Reading / Audiobooks')
    const sql = makeDailyHabit('sql', 'SQL')
    const relationships = altRelationships('podcasts', 'reading')
    const logsByHabitId = new Map([
      [
        'podcasts',
        [
          buildLogDisplayRecord({ logId: 'p1', date: '2026-07-10' }),
          buildLogDisplayRecord({ logId: 'p2', date: '2026-07-11' }),
        ],
      ],
      ['reading', [buildLogDisplayRecord({ logId: 'r1', date: '2026-07-10' })]],
      ['sql', [] as ReturnType<typeof buildLogDisplayRecord>[]],
    ])

    const summaries = [podcasts, reading, sql].map((habit) =>
      buildCustomCheckoffPlatformSummary({
        habit,
        logs: logsByHabitId.get(habit.id) ?? [],
        referenceDate: REFERENCE_DATE,
      })
    )
    const enriched = enrichPlatformSummariesWithAlternativeFulfillment({
      summaries,
      habits: [podcasts, reading, sql],
      relationships,
      logsByHabitId,
      referenceDate: REFERENCE_DATE,
    })
    const navigableSummaries = enriched.map((summary) => ({
      href: `/habit/${summary.habitId}`,
      summary,
    }))
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [podcasts, reading, sql],
      relationships,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
    })

    const remainingQueue = filterRemainingFocusQueueByPartitionIds(
      buildRemainingFocusQueue(presentation.remaining, presentation.remainingOverflow),
      partition.remainingIds
    )
    const remainingIds = remainingQueue.map((item) => item.habitId)
    const optionalIds = partition.alreadySatisfied.map((item) => item.habitId)
    const completedIds = partition.completedToday.map((item) => item.habitId)

    // Dashboard Remaining must consume remainingIds — exclusive of Optional / Completed.
    expect(remainingIds).toEqual(['sql'])
    expect(optionalIds.sort()).toEqual(['podcasts', 'reading'])
    expect(remainingIds.some((id) => optionalIds.includes(id))).toBe(false)
    expect(remainingIds.some((id) => completedIds.includes(id))).toBe(false)
    expect(optionalIds.some((id) => completedIds.includes(id))).toBe(false)
    expect(
      new Set([...remainingIds, ...optionalIds, ...completedIds]).size
    ).toBe(remainingIds.length + optionalIds.length + completedIds.length)
  })

  it('moves weekly period-met habits out of Remaining into Optional', () => {
    const climbing = makeWeeklyHabit('climbing', 'Rock Climbing', 1)
    const logsByHabitId = new Map([
      ['climbing', [buildLogDisplayRecord({ logId: 'c1', date: '2026-07-10' })]],
    ])
    const summary = buildCustomCheckoffPlatformSummary({
      habit: climbing,
      logs: logsByHabitId.get('climbing') ?? [],
      referenceDate: REFERENCE_DATE,
    })
    const navigableSummaries = [{ href: '/habit/climbing', summary }]
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [climbing],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const partition = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
      habits: [climbing],
    })
    const remainingQueue = filterRemainingFocusQueueByPartitionIds(
      buildRemainingFocusQueue(presentation.remaining, presentation.remainingOverflow),
      partition.remainingIds
    )

    expect(partition.alreadySatisfied.map((item) => item.habitId)).toEqual(['climbing'])
    expect(partition.remainingIds.has('climbing')).toBe(false)
    expect(remainingQueue.map((item) => item.habitId)).toEqual([])
    expect(partition.completedToday).toEqual([])
  })

  it('uses configured weekly expectation for Podcasts (not name-default daily)', () => {
    const podcasts = makeWeeklyHabit('podcasts', 'Podcasts', 3)
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
    ]
    const summary = buildCustomCheckoffPlatformSummary({
      habit: podcasts,
      logs,
      referenceDate: REFERENCE_DATE,
    })
    const navigableSummaries = [{ href: '/habit/podcasts', summary }]
    const presentation = composeTodaysFocus({
      navigableSummaries,
      goalIndex: null,
      habits: [podcasts],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    const withoutConfig = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
    })
    expect(withoutConfig.remainingIds.has('podcasts')).toBe(true)

    const withConfig = presentAlreadySatisfiedFocusPartition({
      presentation,
      navigableSummaries,
      referenceDate: REFERENCE_DATE,
      habits: [podcasts],
    })
    expect(withConfig.remainingIds.has('podcasts')).toBe(false)
    expect(withConfig.alreadySatisfied.map((item) => item.habitId)).toEqual(['podcasts'])
    expect(withConfig.completedToday).toEqual([])
  })
})

describe('filterRemainingFocusQueueByPartitionIds', () => {
  it('preserves Focus order while dropping ids not in remainingIds', () => {
    const queue = [
      { habitId: 'a' },
      { habitId: 'b' },
      { habitId: 'c' },
    ] as FocusRecommendation[]

    expect(
      filterRemainingFocusQueueByPartitionIds(queue, new Set(['c', 'a'])).map(
        (item) => item.habitId
      )
    ).toEqual(['a', 'c'])
  })
})
