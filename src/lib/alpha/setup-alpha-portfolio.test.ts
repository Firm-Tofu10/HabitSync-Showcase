import { describe, expect, it } from 'vitest'

import { createInMemoryGoalRepository } from '@/lib/goals/goal-repository'

import { ALPHA_PORTFOLIO_GOALS } from './alpha-portfolio-config'

describe('setupAlphaPortfolio', () => {
  it('creates goals with unique titles via repository contract', async () => {
    const repository = createInMemoryGoalRepository()
    const userId = 'user-alpha'

    for (const goalSpec of ALPHA_PORTFOLIO_GOALS) {
      const goal = await repository.create({
        userId,
        title: goalSpec.title,
        description: goalSpec.description,
        displayOrder: goalSpec.displayOrder,
      })
      expect(goal.title).toBe(goalSpec.title)
    }

    const goals = await repository.list(userId)
    expect(goals).toHaveLength(3)
  })

  it('enforces one goal per habit on association', async () => {
    const repository = createInMemoryGoalRepository()
    const userId = 'user-alpha'

    const goalA = await repository.create({
      userId,
      title: ALPHA_PORTFOLIO_GOALS[0].title,
    })
    const goalB = await repository.create({
      userId,
      title: ALPHA_PORTFOLIO_GOALS[1].title,
    })

    await repository.associateHabit(goalA.id, userId, 'habit-1')
    await expect(repository.associateHabit(goalB.id, userId, 'habit-1')).rejects.toThrow(
      /already belongs/
    )
  })
})
