import type { Database } from '@/lib/database.types'

import type { Goal, GoalHabitLink, GoalStatus } from './types'
import { parseGoalConfig } from './goal-completion-groups'

export type GoalRow = Database['public']['Tables']['goals']['Row']
export type GoalInsert = Database['public']['Tables']['goals']['Insert']
export type GoalUpdate = Database['public']['Tables']['goals']['Update']
export type GoalHabitRow = Database['public']['Tables']['goal_habits']['Row']

export function mapGoalRowToDomain(row: GoalRow): Goal {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    status: row.status as GoalStatus,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    archivedAt: row.archived_at,
    displayOrder: row.display_order,
    config: parseGoalConfig(row.config),
  }
}

export function mapGoalHabitRowToDomain(
  row: GoalHabitRow,
  userId: string
): GoalHabitLink {
  return {
    goalId: row.goal_id,
    habitId: row.habit_id,
    userId,
    associatedAt: row.associated_at,
  }
}

export function mapGoalToUpdateRow(goal: Goal): GoalUpdate {
  return {
    title: goal.title,
    description: goal.description,
    status: goal.status,
    display_order: goal.displayOrder,
    completed_at: goal.completedAt,
    archived_at: goal.archivedAt,
    config: goal.config,
  }
}

export function sortGoals(left: Goal, right: Goal): number {
  if (left.displayOrder !== right.displayOrder) {
    return left.displayOrder - right.displayOrder
  }
  return left.createdAt.localeCompare(right.createdAt)
}
