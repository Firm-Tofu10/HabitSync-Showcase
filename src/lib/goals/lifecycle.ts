import type { Goal, GoalStatus } from './types'
import { GoalDomainError } from './types'

const TRANSITIONS: Record<GoalStatus, readonly GoalStatus[]> = {
  active: ['complete', 'retired', 'archived'],
  complete: ['active', 'retired', 'archived'],
  retired: ['active', 'archived'],
  archived: [],
}

export function canTransitionGoalStatus(from: GoalStatus, to: GoalStatus): boolean {
  if (from === to) {
    return true
  }
  return TRANSITIONS[from].includes(to)
}

export function assertGoalStatusTransition(from: GoalStatus, to: GoalStatus): void {
  if (!canTransitionGoalStatus(from, to)) {
    throw new GoalDomainError(`Invalid goal status transition: ${from} → ${to}`)
  }
}

export function applyGoalStatusTransition(goal: Goal, to: GoalStatus, now: string): Goal {
  assertGoalStatusTransition(goal.status, to)

  if (goal.status === to) {
    return goal
  }

  const next: Goal = { ...goal, status: to }

  if (to === 'complete' && !next.completedAt) {
    next.completedAt = now
  }

  if (to === 'archived' && !next.archivedAt) {
    next.archivedAt = now
  }

  if (to === 'active' && (goal.status === 'complete' || goal.status === 'retired')) {
    // Reopened goals remain active; completedAt preserved as historical metadata.
  }

  return next
}

export function isGoalVisibleInActiveLists(status: GoalStatus): boolean {
  return status !== 'archived'
}
