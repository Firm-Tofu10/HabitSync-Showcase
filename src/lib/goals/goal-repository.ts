import { applyGoalStatusTransition, isGoalVisibleInActiveLists } from './lifecycle'
import type {
  CreateGoalInput,
  Goal,
  GoalHabitLink,
  ListGoalsOptions,
  UpdateGoalInput,
  GoalStatus,
} from './types'
import {
  GoalDomainError,
  GoalHabitAssociationError,
  GoalNotFoundError,
} from './types'

export type GoalRepository = {
  create(input: CreateGoalInput): Promise<Goal>
  update(goalId: string, userId: string, input: UpdateGoalInput): Promise<Goal>
  transitionStatus(goalId: string, userId: string, status: GoalStatus): Promise<Goal>
  archive(goalId: string, userId: string): Promise<Goal>
  list(userId: string, options?: ListGoalsOptions): Promise<Goal[]>
  fetch(goalId: string, userId: string): Promise<Goal | null>
  associateHabit(goalId: string, userId: string, habitId: string): Promise<GoalHabitLink>
  dissociateHabit(habitId: string, userId: string): Promise<void>
  listHabitsForGoal(goalId: string, userId: string): Promise<string[]>
  fetchGoalForHabit(habitId: string, userId: string): Promise<Goal | null>
}

export type GoalRepositoryClock = () => string

function normalizeTitle(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) {
    throw new GoalDomainError('Goal title is required')
  }
  return trimmed
}

function sortGoals(left: Goal, right: Goal): number {
  if (left.displayOrder !== right.displayOrder) {
    return left.displayOrder - right.displayOrder
  }
  return left.createdAt.localeCompare(right.createdAt)
}

export function createInMemoryGoalRepository(
  clock: GoalRepositoryClock = () => new Date().toISOString()
): GoalRepository {
  const goals = new Map<string, Goal>()
  const habitToGoal = new Map<string, GoalHabitLink>()

  const requireGoal = (goalId: string, userId: string): Goal => {
    const goal = goals.get(goalId)
    if (!goal || goal.userId !== userId) {
      throw new GoalNotFoundError(goalId)
    }
    return goal
  }

  return {
    async create(input) {
      const now = clock()
      const title = normalizeTitle(input.title)
      const goal: Goal = {
        id: crypto.randomUUID(),
        userId: input.userId,
        title,
        description: input.description?.trim() || null,
        status: 'active',
        createdAt: now,
        completedAt: null,
        archivedAt: null,
        displayOrder: input.displayOrder ?? 0,
        config: input.config ?? {},
      }
      goals.set(goal.id, goal)
      return goal
    },

    async update(goalId, userId, input) {
      const goal = requireGoal(goalId, userId)

      const next: Goal = {
        ...goal,
        title: input.title !== undefined ? normalizeTitle(input.title) : goal.title,
        description:
          input.description !== undefined
            ? input.description?.trim() || null
            : goal.description,
        displayOrder: input.displayOrder ?? goal.displayOrder,
        config: input.config ?? goal.config,
      }

      goals.set(goalId, next)
      return next
    },

    async transitionStatus(goalId, userId, status) {
      const goal = requireGoal(goalId, userId)
      const next = applyGoalStatusTransition(goal, status, clock())
      goals.set(goalId, next)
      return next
    },

    async archive(goalId, userId) {
      return this.transitionStatus(goalId, userId, 'archived')
    },

    async list(userId, options = {}) {
      const includeArchived = options.includeArchived ?? false
      return [...goals.values()]
        .filter((goal) => goal.userId === userId)
        .filter((goal) => includeArchived || isGoalVisibleInActiveLists(goal.status))
        .sort(sortGoals)
    },

    async fetch(goalId, userId) {
      const goal = goals.get(goalId)
      if (!goal || goal.userId !== userId) {
        return null
      }
      return goal
    },

    async associateHabit(goalId, userId, habitId) {
      const goal = requireGoal(goalId, userId)

      if (goal.status === 'archived') {
        throw new GoalHabitAssociationError('Cannot associate habits with an archived goal')
      }

      const normalizedHabitId = habitId.trim()
      if (!normalizedHabitId) {
        throw new GoalHabitAssociationError('habitId is required')
      }

      const existing = habitToGoal.get(normalizedHabitId)
      if (existing && existing.goalId !== goalId) {
        throw new GoalHabitAssociationError(
          `Habit ${normalizedHabitId} already belongs to goal ${existing.goalId}`
        )
      }

      const link: GoalHabitLink = {
        goalId,
        habitId: normalizedHabitId,
        userId,
        associatedAt: clock(),
      }
      habitToGoal.set(normalizedHabitId, link)
      return link
    },

    async dissociateHabit(habitId, userId) {
      const existing = habitToGoal.get(habitId)
      if (!existing || existing.userId !== userId) {
        return
      }
      habitToGoal.delete(habitId)
    },

    async listHabitsForGoal(goalId, userId) {
      requireGoal(goalId, userId)
      return [...habitToGoal.values()]
        .filter((link) => link.goalId === goalId && link.userId === userId)
        .map((link) => link.habitId)
        .sort()
    },

    async fetchGoalForHabit(habitId, userId) {
      const link = habitToGoal.get(habitId)
      if (!link || link.userId !== userId) {
        return null
      }
      return goals.get(link.goalId) ?? null
    },
  }
}

export { GoalHabitAssociationError, GoalNotFoundError }
