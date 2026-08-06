import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import { createSupabaseGoalRepository } from '@/lib/goals/supabase-goal-repository'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'

import type { PortfolioInspectionSnapshot } from './types'

export async function inspectPortfolio(
  supabase: SupabaseClient<Database>,
  userId: string,
  referenceDate?: string
): Promise<PortfolioInspectionSnapshot> {
  const inspectedAt = referenceDate ?? new Date().toISOString().slice(0, 10)

  const { data: habitRows, error: habitError } = await supabase
    .from('habits')
    .select('id, name, activity_archetype_id, archetype_config, is_active')
    .eq('user_id', userId)
    .order('name')

  if (habitError) {
    throw new Error(`Portfolio inspect failed (habits): ${habitError.message}`)
  }

  const habits = (habitRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    activityArchetypeId: row.activity_archetype_id,
    archetypeConfig: row.archetype_config,
    isActive: row.is_active !== false,
  }))

  const habitIds = habits.map((habit) => habit.id)
  let metrics: PortfolioInspectionSnapshot['metrics'] = []

  if (habitIds.length > 0) {
    const { data: metricRows, error: metricError } = await supabase
      .from('metrics')
      .select('id, habit_id, name, unit')
      .in('habit_id', habitIds)

    if (metricError) {
      throw new Error(`Portfolio inspect failed (metrics): ${metricError.message}`)
    }

    metrics = (metricRows ?? [])
      .filter((row): row is typeof row & { habit_id: string } => row.habit_id !== null)
      .map((row) => ({
        id: row.id,
        habitId: row.habit_id,
        name: row.name,
        unit: row.unit,
      }))
  }

  const goalRepository = createSupabaseGoalRepository(supabase)
  const goalRows = await goalRepository.list(userId, { includeArchived: true })
  const goals = goalRows.map((goal) => ({
    id: goal.id,
    title: goal.title,
    config: goal.config,
    displayOrder: goal.displayOrder,
  }))

  const goalHabitAssociations: PortfolioInspectionSnapshot['goalHabitAssociations'] = []

  for (const habit of habits) {
    const goal = await goalRepository.fetchGoalForHabit(habit.id, userId)
    if (goal) {
      goalHabitAssociations.push({ habitId: habit.id, goalId: goal.id })
    }
  }

  const relationshipRepository = createSupabaseHabitRelationshipRepository(supabase)
  const relationships = await relationshipRepository.listForUser(userId)

  return {
    userId,
    inspectedAt,
    habits,
    metrics,
    goals,
    goalHabitAssociations,
    relationships,
  }
}
