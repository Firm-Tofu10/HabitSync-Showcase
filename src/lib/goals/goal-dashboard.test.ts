import { describe, expect, it } from 'vitest'

import type { Database } from '@/lib/database.types'

import {
  composeGoalDashboardIndex,
  composeGoalPortfolioSummary,
  presentLatestActivityLabel,
} from './goal-dashboard'
import { makeSummary } from './goal-dashboard.test-helpers'
import type { Goal } from './types'

type HabitRow = Database['public']['Tables']['habits']['Row']

function makeGoal(overrides: Partial<Goal> = {}): Goal {
  return {
    id: 'goal-1',
    userId: 'user-1',
    title: 'Graduate College',
    description: 'Finish degree',
    status: 'active',
    createdAt: '2026-07-01T00:00:00.000Z',
    completedAt: null,
    archivedAt: null,
    displayOrder: 0,
    config: {},
    ...overrides,
  }
}

function makeHabit(overrides: Partial<HabitRow> = {}): HabitRow {
  return {
    id: 'habit-1',
    name: 'Programming',
    user_id: 'user-1',
    activity_archetype_id: 'learning',
    archetype_config: null,
    category: null,
    created_at: '2026-07-01T00:00:00.000Z',
    is_active: true,
    ...overrides,
  }
}

describe('goal dashboard composition', () => {
  it('composes portfolio members from existing platform summaries', () => {
    const goal = makeGoal()
    const habit = makeHabit()
    const summary = makeSummary()

    const portfolio = composeGoalPortfolioSummary(
      goal,
      [habit],
      [habit.id],
      [summary],
      new Set([habit.id])
    )

    expect(portfolio.members).toHaveLength(1)
    expect(portfolio.members[0]?.healthLabel).toBe('Healthy')
    expect(portfolio.counts.totalHabits).toBe(1)
    expect(portfolio.latestActivityLabel).toBe('Yesterday')
    expect(portfolio.completionGroups).toEqual([])
  })

  it('composes completion groups for cybersecurity career goal', () => {
    const goal = makeGoal({
      title: 'Cybersecurity Career',
      config: {
        completionGroups: [
          {
            id: 'project-work',
            name: 'Project Work',
            rule: 'complete_any_one',
            memberHabitIds: ['habit-trader', 'habit-sync'],
          },
        ],
      },
    })
    const habitSync = makeHabit({ id: 'habit-sync', name: 'HabitSync Development' })
    const trader = makeHabit({ id: 'habit-trader', name: 'TraderForge' })
    const syncSummary = makeSummary({
      habitId: 'habit-sync',
      habitName: 'HabitSync Development',
      habitConsistency: { lastActiveDate: '2026-07-10' } as never,
    })
    const traderSummary = makeSummary({
      habitId: 'habit-trader',
      habitName: 'TraderForge',
      habitConsistency: { lastActiveDate: '2026-07-12' } as never,
    })

    const portfolio = composeGoalPortfolioSummary(
      goal,
      [habitSync, trader],
      [habitSync.id, trader.id],
      [syncSummary, traderSummary],
      new Set([habitSync.id, trader.id]),
      '2026-07-12'
    )

    expect(portfolio.completionGroups).toHaveLength(1)
    expect(portfolio.completionGroups[0]?.satisfiedToday).toBe(true)
    expect(portfolio.completionGroups[0]?.satisfiedByHabitName).toBe('TraderForge')
  })

  it('preserves goal ordering in dashboard index', () => {
    const activeGoal = makeGoal({ id: 'goal-a', displayOrder: 0 })
    const secondGoal = makeGoal({ id: 'goal-b', title: 'Health', displayOrder: 1 })

    const index = composeGoalDashboardIndex({
      goals: [activeGoal, secondGoal],
      habitRows: [makeHabit()],
      habitGoalMap: { 'habit-1': 'goal-a' },
      platformSummaries: [makeSummary()],
      referenceDate: '2026-07-10',
    })

    expect(index.summaries.map((item) => item.goal.id)).toEqual(['goal-a', 'goal-b'])
    expect(index.summaries[0]?.members).toHaveLength(1)
    expect(index.unassignedMembers).toHaveLength(0)
  })

  it('uses supplied CTC referenceDate when platform summaries are empty', () => {
    const goal = makeGoal()
    const index = composeGoalDashboardIndex({
      goals: [goal],
      habitRows: [],
      habitGoalMap: {},
      platformSummaries: [],
      referenceDate: '2026-07-09',
    })

    expect(index.summaries).toHaveLength(1)
    expect(index.summaries[0]?.goalHealth.referenceDate).toBe('2026-07-09')
  })

  it('does not invent a UTC calendar day in goal dashboard composition', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const source = readFileSync(resolve(process.cwd(), 'src/lib/goals/goal-dashboard.ts'), 'utf8')
    expect(source).not.toMatch(/toISOString\(\)\s*\.\s*slice\(\s*0\s*,\s*10\s*\)/)
  })

  it('presents latest activity without re-evaluating engines', () => {
    expect(presentLatestActivityLabel(makeSummary())).toBe('Yesterday')
    expect(
      presentLatestActivityLabel(
        makeSummary({
          habitHealth: {
            ...makeSummary().habitHealth,
            evidence: {
              evaluatedAt: '2026-07-10',
              components: [],
              inputsSummary: { daysSinceLastPerformed: 0 },
            },
          },
        })
      )
    ).toBe('Today')
  })
})
