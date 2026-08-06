import { describe, expect, it } from 'vitest'

import type { Database } from '@/lib/database.types'

import {
  isHabitCadenceExpectedOnDate,
  isPortfolioCadenceExpectedOnDate,
  isWorkdayDateKey,
  readWeekdayMonday0InTimezone,
} from './cadence'
import {
  filterPlatformSummariesForDashboardToday,
  presentGoalPortfolioForToday,
} from './portfolio-cadence-presentation'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import type { Goal } from '@/lib/goals/types'

type HabitRow = Database['public']['Tables']['habits']['Row']

function makeHabit(overrides: Partial<HabitRow> = {}): HabitRow {
  return {
    id: 'habit-workday',
    name: 'Pack Lunch',
    user_id: 'user-1',
    activity_archetype_id: 'custom',
    archetype_config: {
      portfolioCadence: { preset: 'workdays', daysPerWeek: 5 },
    },
    category: null,
    created_at: '2026-07-01T00:00:00.000Z',
    is_active: true,
    ...overrides,
  }
}

describe('portfolio cadence expectation', () => {
  it('treats Saturday and Sunday as non-workdays in the user timezone', () => {
    expect(readWeekdayMonday0InTimezone('2026-07-11', 'America/Denver')).toBe(5)
    expect(readWeekdayMonday0InTimezone('2026-07-12', 'America/Denver')).toBe(6)
    expect(isWorkdayDateKey('2026-07-11', 'America/Denver')).toBe(false)
    expect(isWorkdayDateKey('2026-07-12', 'America/Denver')).toBe(false)
  })

  it('expects workday habits Monday through Friday only', () => {
    const cadence = { preset: 'workdays' as const, daysPerWeek: 5 }

    expect(isPortfolioCadenceExpectedOnDate(cadence, '2026-07-10', 'America/Denver')).toBe(true)
    expect(isPortfolioCadenceExpectedOnDate(cadence, '2026-07-11', 'America/Denver')).toBe(false)
    expect(isPortfolioCadenceExpectedOnDate(cadence, '2026-07-12', 'America/Denver')).toBe(false)
  })

  it('keeps daily and weekly habits visible on weekends', () => {
    expect(
      isPortfolioCadenceExpectedOnDate(
        { preset: 'daily', daysPerWeek: 7 },
        '2026-07-12',
        'America/Denver'
      )
    ).toBe(true)
    expect(
      isPortfolioCadenceExpectedOnDate(
        { preset: 'weekly', daysPerWeek: 1 },
        '2026-07-12',
        'America/Denver'
      )
    ).toBe(true)
  })

  it('filters workday habits from dashboard summaries on Sunday', () => {
    const habit = makeHabit()
    const dailyHabit = makeHabit({
      id: 'habit-daily',
      name: 'Sleep',
      archetype_config: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      },
    })

    const summaries = [
      makeSummary({ habitId: habit.id, habitName: habit.name }),
      makeSummary({ habitId: dailyHabit.id, habitName: dailyHabit.name }),
    ]

    const filtered = filterPlatformSummariesForDashboardToday(
      summaries,
      [habit, dailyHabit],
      '2026-07-12',
      'America/Denver'
    )

    expect(filtered.map((item) => item.habitName)).toEqual(['Sleep'])
  })

  it('excludes capacity-paused habits from dashboard summaries during vacation', () => {
    const paused = makeHabit({
      id: 'habit-gym',
      name: 'Gym',
      archetype_config: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      },
    })
    const active = makeHabit({
      id: 'habit-water',
      name: 'Water Intake',
      archetype_config: {
        portfolioCadence: { preset: 'daily', daysPerWeek: 7 },
      },
    })

    const summaries = [
      makeSummary({ habitId: paused.id, habitName: paused.name }),
      makeSummary({ habitId: active.id, habitName: active.name }),
    ]

    const capacity = {
      referenceDate: '2026-07-12',
      habitGoalMap: {},
      events: [
        {
          id: 'vacation-1',
          userId: 'user-1',
          type: 'vacation' as const,
          title: 'Vacation',
          startDate: '2026-07-10',
          endDate: '2026-07-20',
          status: 'active' as const,
          expectationStrategy: 'pause' as const,
          affectedHabitIds: [] as string[],
          affectedGoalIds: [] as string[],
          activeHabitIds: [active.id],
          optionalHabitIds: [],
          createdAt: '2026-07-01T00:00:00.000Z',
        },
      ],
    }

    const filtered = filterPlatformSummariesForDashboardToday(
      summaries,
      [paused, active],
      '2026-07-12',
      'America/Denver',
      capacity
    )

    expect(filtered.map((item) => item.habitName)).toEqual(['Water Intake'])
  })

  it('hides workday goal members and attention warnings on Sunday', () => {
    const habit = makeHabit({ id: 'habit-pack-lunch', name: 'Pack Lunch' })
    const goal: Goal = {
      id: 'goal-wellbeing',
      userId: 'user-1',
      title: 'Personal Wellbeing',
      description: null,
      status: 'active',
      createdAt: '2026-07-01T00:00:00.000Z',
      completedAt: null,
      archivedAt: null,
      displayOrder: 2,
      config: {},
    }

    const portfolio: GoalPortfolioSummary = {
      goal,
      members: [
        {
          habitId: habit.id,
          habitName: habit.name,
          isActive: true,
          platformSummary: makeSummary({ habitId: habit.id, habitName: habit.name }),
          healthLabel: 'Needs attention',
          overviewHref: '/habit/habit-pack-lunch/overview',
          latestActivityLabel: 'Yesterday',
        },
      ],
      counts: {
        totalHabits: 1,
        activeHabits: 1,
        completedHabits: 0,
        retiredHabits: 0,
      },
      latestActivityLabel: 'Yesterday',
      previewHabitNames: [habit.name],
      goalHealth: {
        goalId: goal.id,
        referenceDate: '2026-07-12',
        overallStatus: 'needs_attention',
        memberHabits: [],
        evidence: [],
        contributingHabits: [],
        strongestHabits: [],
        weakestHabits: [
          {
            habitId: habit.id,
            habitName: habit.name,
            habitHealth: makeSummary().habitHealth,
          },
        ],
        healthyCount: 0,
        attentionCount: 1,
        dormantCount: 0,
        confidence: 70,
        generatedAt: '2026-07-12T00:00:00.000Z',
      },
      completionGroups: [],
    }

    const presented = presentGoalPortfolioForToday(
      portfolio,
      [habit],
      '2026-07-12',
      'America/Denver'
    )

    expect(presented.members).toHaveLength(0)
    expect(presented.goalHealth.weakestHabits).toHaveLength(0)
    expect(presented.goalHealth.attentionCount).toBe(0)
    expect(presented.goalHealth.overallStatus).toBe('stable')
  })

  it('defaults habits without cadence metadata to daily expectation', () => {
    expect(isHabitCadenceExpectedOnDate(null, '2026-07-12', 'America/Denver')).toBe(true)
  })
})
