import { describe, expect, it } from 'vitest'

import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { CapacityContext } from '@/lib/capacity'
import type { CapacityEvent } from '@/lib/capacity/capacity-event-types'

import { buildSleepHabitPlatformSummaryFromData } from './sleep-platform-summary'

const sleepHabit = {
  id: 'sleep-habit-1',
  user_id: 'user-1',
  name: 'Sleep',
  category: 'Lifestyle',
  created_at: '2026-01-01T00:00:00.000Z',
  activity_archetype_id: 'sleep' as const,
  configuration: null,
}

function makeLog(date: string, logId: string): LogDisplayRecord {
  return {
    logId,
    date,
    performedAt: `${date}T08:00:00.000Z`,
    loggedAt: `${date}T08:05:00.000Z`,
    sessionTimestamp: `${date}T08:00:00.000Z`,
    scenarioId: null,
    scenarioName: null,
    source: 'sleep',
    isImported: false,
    score: null,
    accuracy: null,
    kills: null,
    misses: null,
    metadata: {
      entryType: 'sleep',
      sleepDurationHours: 7.5,
    },
  }
}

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

describe('buildSleepHabitPlatformSummaryFromData', () => {
  it('builds a contract-complete sleep platform summary from in-memory logs', () => {
    const summary = buildSleepHabitPlatformSummaryFromData({
      habit: sleepHabit,
      logs: [makeLog('2026-06-08', '1'), makeLog('2026-06-09', '2'), makeLog('2026-06-10', '3')],
      referenceDate: '2026-06-10',
    })

    expect(summary.archetypeId).toBe('sleep')
    expect(summary.habitId).toBe('sleep-habit-1')
    expect(summary.habitConsistency.engineVersion).toBe('consistency-v1')
    expect(summary.habitHealth.engineVersion).toBe('health-v2')
    expect(summary.habitPerformance.engineVersion).toBe('performance-v1')
    expect(summary.habitSkill.engineVersion).toBe('skill-v1')
    expect(summary.habitReadiness.engineVersion).toBe('readiness-v1')
    expect(summary.habitCoaching.engineVersion).toBe('coaching-v1')
    expect(summary.coaching.archetypeId).toBe('sleep')
  })

  it('applies vacation capacity to Consistency before composition', () => {
    const gapLogs = [makeLog('2026-06-08', '1'), makeLog('2026-06-10', '2')]

    const withoutVacation = buildSleepHabitPlatformSummaryFromData({
      habit: sleepHabit,
      logs: gapLogs,
      referenceDate: '2026-06-10',
    })
    const withVacation = buildSleepHabitPlatformSummaryFromData({
      habit: sleepHabit,
      logs: gapLogs,
      referenceDate: '2026-06-10',
      capacity: makeVacationCapacity('2026-06-09', '2026-06-09'),
    })

    expect(withoutVacation.habitConsistency.currentStreak).toBe(1)
    expect(withVacation.habitConsistency.currentStreak).toBe(2)
  })
})
