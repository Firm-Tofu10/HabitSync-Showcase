import type { GoalConfig } from './goal-completion-groups'

/** Goal lifecycle states — presentation/metadata policy only. */
export const GOAL_STATUSES = ['active', 'complete', 'retired', 'archived'] as const

export type GoalStatus = (typeof GOAL_STATUSES)[number]

/** Canonical Goal entity (domain model). */
export type Goal = {
  id: string
  userId: string
  title: string
  description: string | null
  status: GoalStatus
  createdAt: string
  completedAt: string | null
  archivedAt: string | null
  displayOrder: number
  config: GoalConfig
}

export type CreateGoalInput = {
  userId: string
  title: string
  description?: string | null
  displayOrder?: number
  config?: GoalConfig
}

export type UpdateGoalInput = {
  title?: string
  description?: string | null
  displayOrder?: number
  config?: GoalConfig
}

/** Associates a habit with at most one goal (v1). */
export type GoalHabitLink = {
  goalId: string
  habitId: string
  userId: string
  associatedAt: string
}

export type ListGoalsOptions = {
  /** When false (default), archived goals are omitted. */
  includeArchived?: boolean
}

export class GoalDomainError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'GoalDomainError'
  }
}

export class GoalNotFoundError extends GoalDomainError {
  constructor(goalId: string) {
    super(`Goal not found: ${goalId}`)
    this.name = 'GoalNotFoundError'
  }
}

export class GoalHabitAssociationError extends GoalDomainError {
  constructor(message: string) {
    super(message)
    this.name = 'GoalHabitAssociationError'
  }
}
