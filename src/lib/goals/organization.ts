import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import { sortGoals } from './goal-persistence'
import type { GoalRepository } from './goal-repository'
import { isGoalVisibleInActiveLists } from './lifecycle'
import type { Goal } from './types'

export type HabitSummary = {
  id: string
  name: string
}

export type GoalsOrganizationState = {
  goals: Goal[]
  archivedGoals: Goal[]
  habits: HabitSummary[]
  habitGoalMap: Record<string, string>
  habitCounts: Record<string, number>
}

export async function loadGoalsOrganizationState(
  repository: GoalRepository,
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<GoalsOrganizationState> {
  const [{ data: habitRows, error: habitsError }, allGoals] = await Promise.all([
    supabase.from('habits').select('id, name').eq('user_id', userId).order('name'),
    repository.list(userId, { includeArchived: true }),
  ])

  if (habitsError) {
    throw new Error(habitsError.message)
  }

  const habits: HabitSummary[] = (habitRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
  }))

  const habitGoalMap: Record<string, string> = {}
  const habitCounts: Record<string, number> = {}

  for (const goal of allGoals) {
    const habitIds = await repository.listHabitsForGoal(goal.id, userId)
    habitCounts[goal.id] = habitIds.length
    for (const habitId of habitIds) {
      habitGoalMap[habitId] = goal.id
    }
  }

  const visibleGoals = allGoals
    .filter((goal) => isGoalVisibleInActiveLists(goal.status))
    .sort(sortGoals)
  const archivedGoals = allGoals.filter((goal) => goal.status === 'archived').sort(sortGoals)

  return {
    goals: visibleGoals,
    archivedGoals,
    habits,
    habitGoalMap,
    habitCounts,
  }
}

export async function swapGoalDisplayOrder(
  repository: GoalRepository,
  userId: string,
  goals: Goal[],
  goalId: string,
  direction: 'up' | 'down'
): Promise<void> {
  const index = goals.findIndex((goal) => goal.id === goalId)
  if (index < 0) {
    return
  }

  const targetIndex = direction === 'up' ? index - 1 : index + 1
  if (targetIndex < 0 || targetIndex >= goals.length) {
    return
  }

  const current = goals[index]
  const adjacent = goals[targetIndex]

  await Promise.all([
    repository.update(current.id, userId, { displayOrder: adjacent.displayOrder }),
    repository.update(adjacent.id, userId, { displayOrder: current.displayOrder }),
  ])
}

export async function setHabitGoalAssignment(
  repository: GoalRepository,
  userId: string,
  habitId: string,
  goalId: string,
  assigned: boolean
): Promise<void> {
  if (!assigned) {
    await repository.dissociateHabit(habitId, userId)
    return
  }

  const existingGoal = await repository.fetchGoalForHabit(habitId, userId)
  if (existingGoal && existingGoal.id !== goalId) {
    await repository.dissociateHabit(habitId, userId)
  }

  await repository.associateHabit(goalId, userId, habitId)
}
