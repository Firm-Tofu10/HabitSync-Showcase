import { describe, expect, it } from 'vitest'

import type { Database } from '@/lib/database.types'
import { composeGoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'
import { generateGoalReview } from '@/lib/goals/goal-review'
import type { Goal } from '@/lib/goals/types'
import { createInMemoryGoalReviewRepository } from '@/lib/product-memory'

type HabitRow = Database['public']['Tables']['habits']['Row']

function makeGoal(): Goal {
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

describe('generateGoalReview', () => {
  it('generates weekly and monthly reviews from existing Goal Health', () => {
    const goal = makeGoal()
    const habit = makeHabit()
    const portfolio = composeGoalPortfolioSummary(
      goal,
      [habit],
      [habit.id],
      [makeSummary()],
      new Set([habit.id])
    )

    const weekly = generateGoalReview({
      userId: 'user-1',
      goal,
      portfolio,
      horizon: 'weekly',
      referenceDate: '2026-07-10',
    })

    expect(weekly.reviewPeriod.horizon).toBe('weekly')
    expect(weekly.startDate).toBe('2026-07-06')
    expect(weekly.endDate).toBe('2026-07-10')
    expect(weekly.goalHealth.overallStatus).toBe(portfolio.goalHealth.overallStatus)
    expect(weekly.generatedSummary).toContain('Graduate College')
    expect(weekly.evidence.some((item) => item.source.startsWith('ReviewPeriod'))).toBe(true)

    const monthly = generateGoalReview({
      userId: 'user-1',
      goal,
      portfolio,
      horizon: 'monthly',
      referenceDate: '2026-07-10',
    })

    expect(monthly.reviewPeriod.horizon).toBe('monthly')
    expect(monthly.startDate).toBe('2026-07-01')
  })

  it('persists generated reviews through Product Memory repository', async () => {
    const repository = createInMemoryGoalReviewRepository(() => '2026-07-10T12:00:00.000Z')
    const goal = makeGoal()
    const habit = makeHabit()
    const portfolio = composeGoalPortfolioSummary(
      goal,
      [habit],
      [habit.id],
      [makeSummary()],
      new Set([habit.id])
    )

    const draft = generateGoalReview({
      userId: 'user-1',
      goal,
      portfolio,
      horizon: 'weekly',
      referenceDate: '2026-07-10',
    })

    const saved = await repository.save(draft)
    const listed = await repository.listForGoal(goal.id, 'user-1')

    expect(saved.id).toBeTruthy()
    expect(listed).toHaveLength(1)
    expect(listed[0]?.generatedSummary).toBe(draft.generatedSummary)
  })
})
