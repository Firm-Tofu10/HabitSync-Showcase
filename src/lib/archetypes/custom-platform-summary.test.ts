import { describe, expect, it } from 'vitest'

import { buildLogDisplayRecord } from '@/lib/analytics/test-fixtures'
import type { Database } from '@/lib/database.types'

import { buildCustomCheckoffPlatformSummary } from './custom-platform-summary'

type HabitRow = Database['public']['Tables']['habits']['Row']

function makeCheckoffHabit(
  overrides: Partial<HabitRow> & Pick<HabitRow, 'id' | 'name'>
): HabitRow {
  return {
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'weekly', daysPerWeek: 3 },
      habitExpectation: {
        frequency: 'weekly',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      },
    },
    created_at: '2026-01-01T00:00:00.000Z',
    is_active: true,
    ...overrides,
  } as HabitRow
}

describe('buildCustomCheckoffPlatformSummary expectation pipeline', () => {
  it('counts weekly sessions by log entries, not distinct active days', () => {
    const habit = makeCheckoffHabit({ id: 'podcasts', name: 'Podcasts' })
    const referenceDate = '2026-07-12'

    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      referenceDate,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-10' }),
      ],
    })

    const evaluation = summary.habitHealth?.expectationEvaluation

    expect(evaluation).toMatchObject({
      progressCount: 3,
      targetCount: 3,
      progressLabel: '3 / 3 sessions',
      useWeeklyCadence: true,
      state: 'satisfied',
    })
    expect(summary.habitConsistency?.activeDaysThisWeek).toBe(1)
    expect(summary.activitySummary?.weekSessionCount).toBe(3)
  })

  it('matches Boot.dev evaluation shape for weekly session expectations', () => {
    const habit = makeCheckoffHabit({ id: 'podcasts', name: 'Podcasts' })
    const referenceDate = '2026-07-12'

    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      referenceDate,
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-08' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-09' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-11' }),
      ],
    })

    const evaluation = summary.habitHealth?.expectationEvaluation

    expect(evaluation).toEqual(
      expect.objectContaining({
        state: 'satisfied',
        progressCount: 3,
        targetCount: 3,
        progressLabel: '3 / 3 sessions',
        suppressDailyRecencyPenalty: true,
        suppressLegacyAttention: true,
        useWeeklyCadence: true,
      })
    )
    expect(typeof evaluation?.baselineScore).toBe('number')
    expect(typeof evaluation?.remainingPossible).toBe('number')
  })

  it('keeps daily expectations on active days rather than session count', () => {
    const habit = makeCheckoffHabit({
      id: 'reading',
      name: 'Reading / Audiobooks',
      archetype_config: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
        habitExpectation: {
          frequency: 'daily',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'low',
        },
      },
    })

    const summary = buildCustomCheckoffPlatformSummary({
      habit,
      referenceDate: '2026-07-12',
      logs: [
        buildLogDisplayRecord({ logId: '1', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '2', date: '2026-07-10' }),
        buildLogDisplayRecord({ logId: '3', date: '2026-07-11' }),
      ],
    })

    expect(summary.habitHealth?.expectationEvaluation).toMatchObject({
      progressCount: 2,
      targetCount: 1,
      state: 'satisfied',
    })
  })

  it('records Yes/No Habit Day outcomes without treating No as activity', () => {
    const onTime = makeCheckoffHabit({
      id: 'on-time',
      name: 'On Time to Work',
      archetype_config: {
        portfolioCadence: { preset: 'workdays', daysPerWeek: 5 },
        habitExpectation: {
          frequency: 'daily',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'high',
        },
      },
    })
    const packLunch = makeCheckoffHabit({
      id: 'pack-lunch',
      name: 'Pack Lunch',
      archetype_config: {
        portfolioCadence: { preset: 'workdays', daysPerWeek: 5 },
        habitExpectation: {
          frequency: 'daily',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'medium',
        },
      },
    })
    const referenceDate = '2026-07-14'

    const yesSummary = buildCustomCheckoffPlatformSummary({
      habit: onTime,
      referenceDate,
      logs: [
        buildLogDisplayRecord({
          logId: 'on-time-yes',
          date: referenceDate,
          metadata: { entryType: 'developer_activity', completionOutcome: 'yes' },
        }),
      ],
    })

    const noSummary = buildCustomCheckoffPlatformSummary({
      habit: packLunch,
      referenceDate,
      logs: [
        buildLogDisplayRecord({
          logId: 'pack-lunch-no',
          date: referenceDate,
          metadata: { entryType: 'developer_activity', completionOutcome: 'no' },
        }),
      ],
    })

    expect(yesSummary.checkoffDayOutcome).toBe('yes')
    expect(yesSummary.habitConsistency.lastActiveDate).toBe(referenceDate)

    expect(noSummary.checkoffDayOutcome).toBe('no')
    expect(noSummary.habitConsistency.lastActiveDate).not.toBe(referenceDate)
  })
})
