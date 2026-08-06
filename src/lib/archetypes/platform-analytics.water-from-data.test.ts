import { describe, expect, it } from 'vitest'

import type { CapacityContext } from '@/lib/capacity'
import type { CapacityEvent } from '@/lib/capacity/capacity-event-types'

import { buildWaterHabitPlatformSummaryFromData } from './platform-analytics'

const waterHabit = {
  id: 'water-habit-1',
  user_id: 'user-1',
  name: 'Water',
  category: 'Lifestyle',
  created_at: '2026-01-01T00:00:00.000Z',
  activity_archetype_id: 'water_intake' as const,
  configuration: null,
}

const vacationGapEntries = [
  {
    logId: '1',
    date: '2026-06-08',
    performedAt: '2026-06-08T10:00:00.000Z',
    loggedAt: '2026-06-08T10:00:00.000Z',
    amountOz: 64,
  },
  {
    logId: '2',
    date: '2026-06-10',
    performedAt: '2026-06-10T10:00:00.000Z',
    loggedAt: '2026-06-10T10:00:00.000Z',
    amountOz: 64,
  },
]

function makeVacationCapacity(startDate: string, endDate: string): CapacityContext {
  const event: CapacityEvent = {
    id: 'vacation-1',
    userId: 'user-1',
    type: 'vacation',
    title: 'Vacation',
    startDate,
    endDate,
    status: 'active',
    expectationStrategy: 'pause',
    affectedHabitIds: [],
    affectedGoalIds: [],
    activeHabitIds: [],
    optionalHabitIds: [],
    createdAt: '2026-06-01T00:00:00.000Z',
  }
  return {
    referenceDate: endDate,
    events: [event],
    habitGoalMap: {},
  }
}

describe('buildWaterHabitPlatformSummaryFromData', () => {
  it('builds a contract-complete water platform summary from in-memory data', () => {
    const summary = buildWaterHabitPlatformSummaryFromData({
      habit: waterHabit,
      entries: [
        {
          logId: '1',
          date: '2026-06-08',
          performedAt: '2026-06-08T10:00:00.000Z',
          loggedAt: '2026-06-08T10:00:00.000Z',
          amountOz: 32,
        },
        {
          logId: '2',
          date: '2026-06-09',
          performedAt: '2026-06-09T11:00:00.000Z',
          loggedAt: '2026-06-09T11:00:00.000Z',
          amountOz: 64,
        },
        {
          logId: '3',
          date: '2026-06-10',
          performedAt: '2026-06-10T09:00:00.000Z',
          loggedAt: '2026-06-10T09:00:00.000Z',
          amountOz: 48,
        },
      ],
      metrics: [],
      referenceDate: '2026-06-10',
    })

    expect(summary.archetypeId).toBe('water_intake')
    expect(summary.habitId).toBe('water-habit-1')
    expect(summary.habitConsistency.engineVersion).toBe('consistency-v1')
    expect(summary.habitHealth.engineVersion).toBe('health-v2')
    expect(summary.habitPerformance.engineVersion).toBe('performance-v1')
    expect(summary.habitSkill.engineVersion).toBe('skill-v1')
    expect(summary.habitReadiness.engineVersion).toBe('readiness-v1')
    expect(summary.habitCoaching.engineVersion).toBe('coaching-v1')
    expect(summary.coaching.archetypeId).toBe('water_intake')
    expect(summary.activitySummary.archetypeId).toBe('water_intake')
  })

  it('applies vacation capacity to Consistency before composition', () => {
    const withoutVacation = buildWaterHabitPlatformSummaryFromData({
      habit: waterHabit,
      entries: vacationGapEntries,
      metrics: [],
      referenceDate: '2026-06-10',
    })
    const withVacation = buildWaterHabitPlatformSummaryFromData({
      habit: waterHabit,
      entries: vacationGapEntries,
      metrics: [],
      referenceDate: '2026-06-10',
      capacity: makeVacationCapacity('2026-06-09', '2026-06-09'),
    })

    // Gap day without vacation breaks Active Streak; with vacation the streak continues.
    expect(withoutVacation.habitConsistency.currentStreak).toBe(1)
    expect(withVacation.habitConsistency.currentStreak).toBe(2)
  })
})
