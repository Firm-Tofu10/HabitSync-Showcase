import { beforeEach, describe, expect, it } from 'vitest'

import {
  createSupabaseGoalRepository,
  GoalHabitAssociationError,
  GoalNotFoundError,
} from '@/lib/goals'
import {
  createEmptyGoalsSupabaseTestStore,
  createGoalsSupabaseTestClient,
  type GoalsSupabaseTestStore,
} from '@/lib/goals/testing/create-goals-supabase-test-client'

describe('SupabaseGoalRepository integration', () => {
  const userId = 'user-1'
  const otherUserId = 'user-2'
  let tick = 0
  let store: GoalsSupabaseTestStore
  let repo: ReturnType<typeof createSupabaseGoalRepository>

  beforeEach(() => {
    tick = 0
    store = createEmptyGoalsSupabaseTestStore()
    store.habits.push(
      { id: 'habit-1', user_id: userId },
      { id: 'habit-2', user_id: userId },
      { id: 'habit-other', user_id: otherUserId }
    )
    repo = createSupabaseGoalRepository(
      createGoalsSupabaseTestClient(store),
      () => {
        tick += 1
        return `2026-07-10T12:00:0${tick}.000Z`
      }
    )
  })

  it('persists goal CRUD operations', async () => {
    const created = await repo.create({
      userId,
      title: 'Learn Rust',
      description: 'Systems programming',
      displayOrder: 3,
    })

    expect(created.status).toBe('active')
    expect(store.goals).toHaveLength(1)

    const updated = await repo.update(created.id, userId, {
      title: 'Learn Rustacean Skills',
      displayOrder: 1,
    })
    expect(updated.title).toBe('Learn Rustacean Skills')
    expect(updated.displayOrder).toBe(1)

    const fetched = await repo.fetch(created.id, userId)
    expect(fetched?.title).toBe('Learn Rustacean Skills')
  })

  it('persists lifecycle transitions and timestamps', async () => {
    const goal = await repo.create({ userId, title: 'Lifecycle goal' })

    const completed = await repo.transitionStatus(goal.id, userId, 'complete')
    expect(completed.status).toBe('complete')
    expect(completed.completedAt).toBeTruthy()
    expect(store.goals[0]?.completed_at).toBeTruthy()

    const archived = await repo.archive(goal.id, userId)
    expect(archived.status).toBe('archived')
    expect(archived.archivedAt).toBeTruthy()
    expect(store.goals[0]?.archived_at).toBeTruthy()
  })

  it('filters archived goals from default list', async () => {
    const active = await repo.create({ userId, title: 'Active goal' })
    const archivedGoal = await repo.create({ userId, title: 'Archived goal' })
    await repo.archive(archivedGoal.id, userId)

    const listed = await repo.list(userId)
    expect(listed.map((goal) => goal.id)).toEqual([active.id])

    const withArchived = await repo.list(userId, { includeArchived: true })
    expect(withArchived).toHaveLength(2)
  })

  it('persists habit associations with one-goal-per-habit enforcement', async () => {
    const goalA = await repo.create({ userId, title: 'Goal A' })
    const goalB = await repo.create({ userId, title: 'Goal B' })

    const link = await repo.associateHabit(goalA.id, userId, 'habit-1')
    expect(link.habitId).toBe('habit-1')
    expect(store.goalHabits).toHaveLength(1)

    await expect(repo.associateHabit(goalB.id, userId, 'habit-1')).rejects.toBeInstanceOf(
      GoalHabitAssociationError
    )

    const habits = await repo.listHabitsForGoal(goalA.id, userId)
    expect(habits).toEqual(['habit-1'])

    const goalForHabit = await repo.fetchGoalForHabit('habit-1', userId)
    expect(goalForHabit?.id).toBe(goalA.id)
  })

  it('dissociates habits and allows reassignment', async () => {
    const goalA = await repo.create({ userId, title: 'Goal A' })
    const goalB = await repo.create({ userId, title: 'Goal B' })

    await repo.associateHabit(goalA.id, userId, 'habit-2')
    await repo.dissociateHabit('habit-2', userId)
    await repo.associateHabit(goalB.id, userId, 'habit-2')

    expect(await repo.fetchGoalForHabit('habit-2', userId)).toMatchObject({ id: goalB.id })
    expect(store.goalHabits).toHaveLength(1)
    expect(store.goalHabits[0]?.goal_id).toBe(goalB.id)
  })

  it('enforces user isolation on fetch and update', async () => {
    const goal = await repo.create({ userId, title: 'Private goal' })

    expect(await repo.fetch(goal.id, otherUserId)).toBeNull()
    await expect(repo.update(goal.id, otherUserId, { title: 'Hacked' })).rejects.toBeInstanceOf(
      GoalNotFoundError
    )
  })

  it('rejects associating habits owned by another user', async () => {
    const goal = await repo.create({ userId, title: 'My goal' })

    await expect(repo.associateHabit(goal.id, userId, 'habit-other')).rejects.toBeInstanceOf(
      GoalHabitAssociationError
    )
  })

  it('rejects associations on archived goals', async () => {
    const goal = await repo.create({ userId, title: 'Archived goal' })
    await repo.archive(goal.id, userId)

    await expect(repo.associateHabit(goal.id, userId, 'habit-1')).rejects.toBeInstanceOf(
      GoalHabitAssociationError
    )
  })
})
