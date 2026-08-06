import { beforeEach, describe, expect, it } from 'vitest'

import {
  applyGoalStatusTransition,
  assertGoalStatusTransition,
  canTransitionGoalStatus,
  createInMemoryGoalRepository,
  GoalHabitAssociationError,
  GoalNotFoundError,
} from '@/lib/goals'

describe('goal lifecycle', () => {
  it('allows documented transitions from active', () => {
    expect(canTransitionGoalStatus('active', 'complete')).toBe(true)
    expect(canTransitionGoalStatus('active', 'retired')).toBe(true)
    expect(canTransitionGoalStatus('active', 'archived')).toBe(true)
    expect(canTransitionGoalStatus('active', 'active')).toBe(true)
  })

  it('blocks transitions from archived', () => {
    expect(canTransitionGoalStatus('archived', 'active')).toBe(false)
    assertGoalStatusTransition('archived', 'archived')
    expect(() => assertGoalStatusTransition('archived', 'active')).toThrow(
      /Invalid goal status transition/
    )
  })

  it('sets completedAt and archivedAt timestamps on transition', () => {
    const base = {
      id: 'goal-1',
      userId: 'user-1',
      title: 'Learn Python',
      description: null,
      status: 'active' as const,
      createdAt: '2026-07-01T00:00:00.000Z',
      completedAt: null,
      archivedAt: null,
      displayOrder: 0,
    }

    const completed = applyGoalStatusTransition(base, 'complete', '2026-07-05T12:00:00.000Z')
    expect(completed.status).toBe('complete')
    expect(completed.completedAt).toBe('2026-07-05T12:00:00.000Z')

    const archived = applyGoalStatusTransition(completed, 'archived', '2026-07-10T12:00:00.000Z')
    expect(archived.status).toBe('archived')
    expect(archived.archivedAt).toBe('2026-07-10T12:00:00.000Z')
    expect(archived.completedAt).toBe('2026-07-05T12:00:00.000Z')
  })
})

describe('in-memory GoalRepository', () => {
  const userId = 'user-1'
  let tick = 0
  let repo: ReturnType<typeof createInMemoryGoalRepository>

  beforeEach(() => {
    tick = 0
    repo = createInMemoryGoalRepository(() => {
      tick += 1
      return `2026-07-10T12:00:0${tick}.000Z`
    })
  })

  it('creates goals with active status', async () => {
    const goal = await repo.create({
      userId,
      title: '  Stay Hydrated ',
      description: ' Daily water ',
      displayOrder: 2,
    })

    expect(goal.title).toBe('Stay Hydrated')
    expect(goal.description).toBe('Daily water')
    expect(goal.status).toBe('active')
    expect(goal.displayOrder).toBe(2)
    expect(goal.completedAt).toBeNull()
    expect(goal.archivedAt).toBeNull()
  })

  it('updates goal metadata without changing lifecycle', async () => {
    const created = await repo.create({ userId, title: 'Learning' })
    const updated = await repo.update(created.id, userId, {
      title: 'Software Engineering',
      description: 'Boot.dev and projects',
      displayOrder: 1,
    })

    expect(updated.title).toBe('Software Engineering')
    expect(updated.description).toBe('Boot.dev and projects')
    expect(updated.status).toBe('active')
    expect(updated.displayOrder).toBe(1)
  })

  it('archives goals and omits them from default list', async () => {
    const goal = await repo.create({ userId, title: 'Archive me' })
    const archived = await repo.archive(goal.id, userId)

    expect(archived.status).toBe('archived')
    expect(archived.archivedAt).toBeTruthy()

    const activeList = await repo.list(userId)
    expect(activeList.some((item) => item.id === goal.id)).toBe(false)

    const all = await repo.list(userId, { includeArchived: true })
    expect(all.some((item) => item.id === goal.id)).toBe(true)
  })

  it('associates habits with at most one goal per habit', async () => {
    const goalA = await repo.create({ userId, title: 'Goal A' })
    const goalB = await repo.create({ userId, title: 'Goal B' })

    await repo.associateHabit(goalA.id, userId, 'habit-1')

    await expect(repo.associateHabit(goalB.id, userId, 'habit-1')).rejects.toBeInstanceOf(
      GoalHabitAssociationError
    )

    const habitsForA = await repo.listHabitsForGoal(goalA.id, userId)
    expect(habitsForA).toEqual(['habit-1'])

    const goalForHabit = await repo.fetchGoalForHabit('habit-1', userId)
    expect(goalForHabit?.id).toBe(goalA.id)
  })

  it('dissociates habits and allows reassignment', async () => {
    const goalA = await repo.create({ userId, title: 'Goal A' })
    const goalB = await repo.create({ userId, title: 'Goal B' })

    await repo.associateHabit(goalA.id, userId, 'habit-2')
    await repo.dissociateHabit('habit-2', userId)
    await repo.associateHabit(goalB.id, userId, 'habit-2')

    const goalForHabit = await repo.fetchGoalForHabit('habit-2', userId)
    expect(goalForHabit?.id).toBe(goalB.id)
  })

  it('prevents associating habits with archived goals', async () => {
    const goal = await repo.create({ userId, title: 'Archived goal' })
    await repo.archive(goal.id, userId)

    await expect(repo.associateHabit(goal.id, userId, 'habit-3')).rejects.toBeInstanceOf(
      GoalHabitAssociationError
    )
  })

  it('supports lifecycle transitions through the repository', async () => {
    const goal = await repo.create({ userId, title: 'Lifecycle' })

    const completed = await repo.transitionStatus(goal.id, userId, 'complete')
    expect(completed.status).toBe('complete')
    expect(completed.completedAt).toBeTruthy()

    const retired = await repo.transitionStatus(goal.id, userId, 'retired')
    expect(retired.status).toBe('retired')

    const reactivated = await repo.transitionStatus(goal.id, userId, 'active')
    expect(reactivated.status).toBe('active')
  })

  it('scopes fetch and update by user', async () => {
    const goal = await repo.create({ userId, title: 'Private' })

    await expect(repo.update(goal.id, 'other-user', { title: 'Hack' })).rejects.toBeInstanceOf(
      GoalNotFoundError
    )
    expect(await repo.fetch(goal.id, 'other-user')).toBeNull()
  })

  it('lists goals ordered by displayOrder then createdAt', async () => {
    const second = await repo.create({ userId, title: 'Second', displayOrder: 2 })
    const first = await repo.create({ userId, title: 'First', displayOrder: 1 })

    const listed = await repo.list(userId)
    expect(listed.map((goal) => goal.id)).toEqual([first.id, second.id])
  })
})
