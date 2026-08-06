import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import {
  printCheckoffSessionCountTrace,
  traceCheckoffSessionCountPipeline,
} from '@/lib/debug/checkoff-session-count-trace'
import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import { composeTodaysFocus } from '@/lib/focus/focus-engine'
import { getDefaultPerformedDate } from '@/lib/logs/default-performed-date'
import type { Database } from '@/lib/database.types'
import {
  countCheckoffSessionsInCalendarWeek,
  traceCountCheckoffSessionsInCalendarWeek,
} from '@/lib/habits/checkoff-expectation-progress'
import { presentAlreadySatisfiedFocusPartition } from '@/lib/presentation/already-satisfied-focus'

type HabitRow = Database['public']['Tables']['habits']['Row']

const REFERENCE_DATE = '2026-07-12'
const TIMEZONE = 'America/Denver'
const CUTOFF = '04:00'

function makeWeeklyCheckoffHabit(overrides: Partial<HabitRow> = {}): HabitRow {
  return {
    id: 'podcasts',
    name: 'Podcasts',
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'weekly', daysPerWeek: 1 },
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
      portfolioCadence: { preset: 'weekly', daysPerWeek: 1 },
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

describe('checkoff session count trace', () => {
  it('counts three podcast sessions on one day', () => {
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10', source: 'developer' }),
    ]

    const counting = traceCountCheckoffSessionsInCalendarWeek(logs, REFERENCE_DATE, 'podcasts')
    expect(counting.finalCount).toBe(3)
    expect(counting.rows.every((row) => row.included)).toBe(true)
  })

  it('counts three podcast sessions across multiple days', () => {
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-08', source: 'developer' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-11', source: 'developer' }),
    ]

    expect(countCheckoffSessionsInCalendarWeek(logs, REFERENCE_DATE)).toBe(3)
  })

  it('excludes a Sunday session before the Monday week start', () => {
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-05', source: 'developer' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-07', source: 'developer' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10', source: 'developer' }),
    ]

    const counting = traceCountCheckoffSessionsInCalendarWeek(logs, REFERENCE_DATE, 'podcasts')
    expect(counting.finalCount).toBe(2)
    expect(counting.rows.find((row) => row.logId === '1')?.reason).toBe('Outside week')
  })

  it('uses habit-day reference date for week window boundaries', () => {
    const { weekStart, weekEnd } = getCalendarWeekRange('2026-07-12')
    expect(weekStart).toBe('2026-07-06')
    expect(weekEnd).toBe('2026-07-12')
  })

  it('maps late-night cutoff before 4 AM to previous habit day', () => {
    const beforeCutoff = new Date('2026-07-13T09:30:00.000Z')
    expect(
      getDefaultPerformedDate(
        { timezone: TIMEZONE, previousDayCutoffTime: CUTOFF },
        beforeCutoff
      )
    ).toBe('2026-07-12')
  })

  it('maps late-night cutoff after 4 AM to current calendar day', () => {
    const afterCutoff = new Date('2026-07-13T11:00:00.000Z')
    expect(
      getDefaultPerformedDate(
        { timezone: TIMEZONE, previousDayCutoffTime: CUTOFF },
        afterCutoff
      )
    ).toBe('2026-07-13')
  })

  it('keeps reading and podcast session counts independent for equivalents', () => {
    const podcastsHabit = makeWeeklyCheckoffHabit()
    const readingHabit = makeReadingHabit()
    const podcastLogs = [
      buildLogDisplayRecord({ logId: 'p1', date: '2026-07-07', source: 'developer' }),
      buildLogDisplayRecord({ logId: 'p2', date: '2026-07-10', source: 'developer' }),
    ]
    const readingLogs = [
      buildLogDisplayRecord({ logId: 'r1', date: '2026-07-07', source: 'developer' }),
    ]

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

    expect(podcastSummary.habitHealth?.expectationEvaluation?.progressCount).toBe(2)
    expect(readingSummary.habitHealth?.expectationEvaluation?.progressCount).toBe(1)
  })

  it('acceptance trace: three sessions produce satisfied expectation and focus completion', () => {
    const habit = makeWeeklyCheckoffHabit()
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '3', date: '2026-07-10', source: 'developer' }),
    ]
    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      logs,
      referenceDate: REFERENCE_DATE,
    })

    const trace = traceCheckoffSessionCountPipeline({
      habit,
      rawRows: logs.map((log) => ({
        id: log.logId,
        date: log.date,
        created_at: log.loggedAt,
        source: log.source,
        habit_id: habit.id,
        metadata: { entryType: 'developer_activity' },
        session_timestamp: log.sessionTimestamp,
      })),
      logs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
      timeSettings: { timezone: TIMEZONE, previousDayCutoffTime: CUTOFF },
      focusInput: {
        navigableSummaries: [{ href: '/habit/podcasts', summary }],
        goalIndex: null,
        habits: [habit],
        relationships: [],
        referenceDate: REFERENCE_DATE,
        timezone: TIMEZONE,
      },
    })

    expect(trace.acceptance.databaseRows).toBe(3)
    expect(trace.acceptance.rowsInsideCalendarWeek).toBe(3)
    expect(trace.acceptance.rowsCounted).toBe(3)
    expect(trace.acceptance.platformProgressCount).toBe(3)
    expect(trace.acceptance.expectationState).toBe('satisfied')
    expect(trace.acceptance.focusExpectationSatisfied).toBe(true)
    // Stage 3B: weekly period met ≠ Habit Day complete. Raw Focus keeps Podcasts in
    // Remaining; dashboard Optional reclassifies via presentAlreadySatisfiedFocusPartition.
    expect(trace.acceptance.remainingFocusExcluded).toBe(false)
    expect(trace.acceptance.completedIncluded).toBe(false)
    expect(trace.firstIncorrectStage).toBeNull()

    const focusPresentation = composeTodaysFocus({
      navigableSummaries: [{ href: '/habit/podcasts', summary }],
      goalIndex: null,
      habits: [habit],
      relationships: [],
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })
    const partition = presentAlreadySatisfiedFocusPartition({
      presentation: focusPresentation,
      navigableSummaries: [{ href: '/habit/podcasts', summary }],
      referenceDate: REFERENCE_DATE,
      habits: [habit],
    })
    expect(partition.remainingIds.has('podcasts')).toBe(false)
    expect(partition.alreadySatisfied.map((item) => item.habitId)).toEqual(['podcasts'])
    expect(partition.completedToday).toEqual([])

    expect(() => printCheckoffSessionCountTrace(trace)).not.toThrow()
  })

  it('detects first incorrect stage when a raw row fails mapping', () => {
    const habit = makeWeeklyCheckoffHabit()
    const logs = [
      buildLogDisplayRecord({ logId: '1', date: '2026-07-10', source: 'developer' }),
      buildLogDisplayRecord({ logId: '2', date: '2026-07-10', source: 'developer' }),
    ]

    const trace = traceCheckoffSessionCountPipeline({
      habit,
      rawRows: [
        {
          id: '1',
          date: '2026-07-10',
          created_at: '2026-07-13T01:00:00.000Z',
          source: 'developer',
          habit_id: habit.id,
          metadata: null,
          session_timestamp: '2026-07-10T12:00:00.000Z',
        },
        {
          id: '2',
          date: '2026-07-10',
          created_at: '2026-07-13T01:01:00.000Z',
          source: 'developer',
          habit_id: habit.id,
          metadata: null,
          session_timestamp: '2026-07-10T12:00:00.000Z',
        },
        {
          id: '3',
          date: null,
          created_at: '2026-07-13T01:02:00.000Z',
          source: 'developer',
          habit_id: habit.id,
          metadata: null,
          session_timestamp: null,
        },
      ],
      logs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(trace.firstIncorrectStage).toBe('fetchLogsForDisplay.mapLogDisplayRow')
    expect(trace.acceptance.rowsCounted).toBe(2)
  })

  it('live-shaped data: two stored podcast rows count as two sessions', () => {
    const habit = makeWeeklyCheckoffHabit({ id: 'ee7be714-376a-44fa-ab0f-dc78fa9a1e60' })
    const logs = [
      buildLogDisplayRecord({ logId: '03baa965', date: '2026-07-07', source: 'developer' }),
      buildLogDisplayRecord({ logId: '9257b7ce', date: '2026-07-10', source: 'developer' }),
    ]

    const trace = traceCheckoffSessionCountPipeline({
      habit,
      logs,
      referenceDate: REFERENCE_DATE,
      timezone: TIMEZONE,
    })

    expect(trace.acceptance.rowsCounted).toBe(2)
    expect(trace.platformSummary.progressCount).toBe(2)
    expect(trace.platformSummary.evaluationState).toBe('healthy_progress')
    expect(trace.firstIncorrectStage).toBeNull()

    expect(trace.platformSummary.evaluationState).toBe('healthy_progress')
    expect(trace.acceptance.focusExpectationSatisfied).toBe(false)
  })
})
