import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  enrichPlatformSummariesWithHabitDayOutcomes,
  hasHabitDayNotTodayAnswer,
} from './habit-day-not-today'

function stubSummary(
  habitId: string,
  overrides: Partial<HabitPlatformSummary> = {}
): HabitPlatformSummary {
  return {
    habitId,
    habitName: habitId,
    archetypeId: 'learning',
    ...overrides,
  } as HabitPlatformSummary
}

describe('habit-day-not-today', () => {
  it('detects explicit Not Today on the summary', () => {
    expect(hasHabitDayNotTodayAnswer({ checkoffDayOutcome: 'no' })).toBe(true)
    expect(hasHabitDayNotTodayAnswer({ checkoffDayOutcome: 'yes' })).toBe(false)
    expect(hasHabitDayNotTodayAnswer({ checkoffDayOutcome: null })).toBe(false)
  })

  it('enriches non-checkoff summaries from Outcome Logging No logs only', () => {
    const summaries = [
      stubSummary('boot'),
      stubSummary('water', { archetypeId: 'water_intake', checkoffDayOutcome: null }),
    ]
    const logsByHabitId = new Map([
      [
        'boot',
        [
          buildLogDisplayRecord({
            logId: 'n1',
            date: '2026-07-12',
            source: 'developer',
            metadata: { entryType: 'developer_activity', completionOutcome: 'no' },
          }),
        ],
      ],
      [
        'water',
        [
          buildLogDisplayRecord({
            logId: 'w1',
            date: '2026-07-12',
            metadata: { entryType: 'water_intake' },
          }),
        ],
      ],
    ])

    const enriched = enrichPlatformSummariesWithHabitDayOutcomes({
      summaries,
      logsByHabitId,
      referenceDate: '2026-07-12',
    })

    expect(enriched.find((item) => item.habitId === 'boot')?.checkoffDayOutcome).toBe('no')
    expect(enriched.find((item) => item.habitId === 'water')?.checkoffDayOutcome).toBeNull()
  })

  it('does not let a later quantitative log clear Not Today', () => {
    const summaries = [stubSummary('water', { archetypeId: 'water_intake' })]
    const logsByHabitId = new Map([
      [
        'water',
        [
          buildLogDisplayRecord({
            logId: 'n1',
            date: '2026-07-12',
            source: 'developer',
            performedAt: '2026-07-12T08:00:00.000Z',
            metadata: { entryType: 'developer_activity', completionOutcome: 'no' },
          }),
          buildLogDisplayRecord({
            logId: 'w1',
            date: '2026-07-12',
            performedAt: '2026-07-12T18:00:00.000Z',
            metadata: { entryType: 'water_intake' },
          }),
        ],
      ],
    ])

    const enriched = enrichPlatformSummariesWithHabitDayOutcomes({
      summaries,
      logsByHabitId,
      referenceDate: '2026-07-12',
    })

    expect(enriched[0]?.checkoffDayOutcome).toBe('no')
  })
})
