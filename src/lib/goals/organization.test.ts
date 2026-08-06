import { describe, expect, it } from 'vitest'

import { createInMemoryGoalRepository } from './goal-repository'
import { setHabitGoalAssignment, swapGoalDisplayOrder } from './organization'

describe('goal organization helpers', () => {
  const userId = 'user-org-test'
  const fixedNow = '2026-07-10T12:00:00.000Z'

  it('associates and dissociates habits', async () => {
    const repository = createInMemoryGoalRepository(() => fixedNow)
    const goal = await repository.create({ userId, title: 'Graduate', displayOrder: 0 })

    await setHabitGoalAssignment(repository, userId, 'habit-a', goal.id, true)
    expect(await repository.fetchGoalForHabit('habit-a', userId)).toMatchObject({ id: goal.id })

    await setHabitGoalAssignment(repository, userId, 'habit-a', goal.id, false)
    expect(await repository.fetchGoalForHabit('habit-a', userId)).toBeNull()
  })

  it('reassigns a habit when moving to another goal', async () => {
    const repository = createInMemoryGoalRepository(() => fixedNow)
    const goalA = await repository.create({ userId, title: 'Health', displayOrder: 0 })
    const goalB = await repository.create({ userId, title: 'Career', displayOrder: 1 })

    await setHabitGoalAssignment(repository, userId, 'habit-x', goalA.id, true)
    await setHabitGoalAssignment(repository, userId, 'habit-x', goalB.id, true)

    expect(await repository.fetchGoalForHabit('habit-x', userId)).toMatchObject({ id: goalB.id })
    expect(await repository.listHabitsForGoal(goalA.id, userId)).toEqual([])
    expect(await repository.listHabitsForGoal(goalB.id, userId)).toEqual(['habit-x'])
  })

  it('swaps display order between adjacent goals', async () => {
    const repository = createInMemoryGoalRepository(() => fixedNow)
    const first = await repository.create({ userId, title: 'First', displayOrder: 0 })
    const second = await repository.create({ userId, title: 'Second', displayOrder: 1 })
    const goals = [first, second]

    await swapGoalDisplayOrder(repository, userId, goals, second.id, 'up')

    const refreshedFirst = await repository.fetch(first.id, userId)
    const refreshedSecond = await repository.fetch(second.id, userId)
    expect(refreshedFirst?.displayOrder).toBe(1)
    expect(refreshedSecond?.displayOrder).toBe(0)
  })
})
