import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import { applyGoalStatusTransition, isGoalVisibleInActiveLists } from './lifecycle'
import {
  mapGoalHabitRowToDomain,
  mapGoalRowToDomain,
  mapGoalToUpdateRow,
  sortGoals,
} from './goal-persistence'
import type { GoalRepository, GoalRepositoryClock } from './goal-repository'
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

function normalizeTitle(title: string): string {
  const trimmed = title.trim()
  if (!trimmed) {
    throw new GoalDomainError('Goal title is required')
  }
  return trimmed
}

function isUniqueViolation(error: { code?: string } | null): boolean {
  return error?.code === '23505'
}

export function createSupabaseGoalRepository(
  supabase: SupabaseClient<Database>,
  clock: GoalRepositoryClock = () => new Date().toISOString()
): GoalRepository {
  const requireGoal = async (goalId: string, userId: string): Promise<Goal> => {
    const goal = await fetchGoal(supabase, goalId, userId)
    if (!goal) {
      throw new GoalNotFoundError(goalId)
    }
    return goal
  }

  return {
    async create(input) {
      const now = clock()
      const { data, error } = await supabase
        .from('goals')
        .insert({
          user_id: input.userId,
          title: normalizeTitle(input.title),
          description: input.description?.trim() || null,
          status: 'active',
          display_order: input.displayOrder ?? 0,
          created_at: now,
          completed_at: null,
          archived_at: null,
          config: input.config ?? {},
        })
        .select('*')
        .single()

      if (error || !data) {
        throw new GoalDomainError(error?.message ?? 'Failed to create goal')
      }

      return mapGoalRowToDomain(data)
    },

    async update(goalId, userId, input) {
      const goal = await requireGoal(goalId, userId)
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

      const { data, error } = await supabase
        .from('goals')
        .update({
          title: next.title,
          description: next.description,
          display_order: next.displayOrder,
          config: next.config,
        })
        .eq('id', goalId)
        .eq('user_id', userId)
        .select('*')
        .single()

      if (error || !data) {
        throw new GoalDomainError(error?.message ?? 'Failed to update goal')
      }

      return mapGoalRowToDomain(data)
    },

    async transitionStatus(goalId, userId, status) {
      const goal = await requireGoal(goalId, userId)
      const next = applyGoalStatusTransition(goal, status, clock())

      const { data, error } = await supabase
        .from('goals')
        .update(mapGoalToUpdateRow(next))
        .eq('id', goalId)
        .eq('user_id', userId)
        .select('*')
        .single()

      if (error || !data) {
        throw new GoalDomainError(error?.message ?? 'Failed to transition goal status')
      }

      return mapGoalRowToDomain(data)
    },

    async archive(goalId, userId) {
      return this.transitionStatus(goalId, userId, 'archived')
    },

    async list(userId, options: ListGoalsOptions = {}) {
      const includeArchived = options.includeArchived ?? false

      let query = supabase
        .from('goals')
        .select('*')
        .eq('user_id', userId)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true })

      if (!includeArchived) {
        query = query.neq('status', 'archived')
      }

      const { data, error } = await query

      if (error) {
        throw new GoalDomainError(error.message)
      }

      return (data ?? []).map(mapGoalRowToDomain).sort(sortGoals)
    },

    async fetch(goalId, userId) {
      return fetchGoal(supabase, goalId, userId)
    },

    async associateHabit(goalId, userId, habitId) {
      const goal = await requireGoal(goalId, userId)

      if (goal.status === 'archived') {
        throw new GoalHabitAssociationError('Cannot associate habits with an archived goal')
      }

      const normalizedHabitId = habitId.trim()
      if (!normalizedHabitId) {
        throw new GoalHabitAssociationError('habitId is required')
      }

      const { data: habit, error: habitError } = await supabase
        .from('habits')
        .select('id')
        .eq('id', normalizedHabitId)
        .eq('user_id', userId)
        .maybeSingle()

      if (habitError) {
        throw new GoalDomainError(habitError.message)
      }

      if (!habit) {
        throw new GoalHabitAssociationError(`Habit not found: ${normalizedHabitId}`)
      }

      const { data: existingLink } = await supabase
        .from('goal_habits')
        .select('goal_id, habit_id')
        .eq('habit_id', normalizedHabitId)
        .maybeSingle()

      if (existingLink && existingLink.goal_id !== goalId) {
        throw new GoalHabitAssociationError(
          `Habit ${normalizedHabitId} already belongs to goal ${existingLink.goal_id}`
        )
      }

      const associatedAt = clock()
      const { data, error } = await supabase
        .from('goal_habits')
        .upsert(
          {
            goal_id: goalId,
            habit_id: normalizedHabitId,
            associated_at: associatedAt,
          },
          { onConflict: 'habit_id' }
        )
        .select('*')
        .single()

      if (error) {
        if (isUniqueViolation(error)) {
          throw new GoalHabitAssociationError(
            `Habit ${normalizedHabitId} is already associated with another goal`
          )
        }
        throw new GoalDomainError(error.message)
      }

      if (!data) {
        throw new GoalDomainError('Failed to associate habit with goal')
      }

      return mapGoalHabitRowToDomain(data, userId)
    },

    async dissociateHabit(habitId, userId) {
      const goal = await fetchGoalForHabit(supabase, habitId, userId)
      if (!goal) {
        return
      }

      const { error } = await supabase
        .from('goal_habits')
        .delete()
        .eq('habit_id', habitId)
        .eq('goal_id', goal.id)

      if (error) {
        throw new GoalDomainError(error.message)
      }
    },

    async listHabitsForGoal(goalId, userId) {
      await requireGoal(goalId, userId)

      const { data, error } = await supabase
        .from('goal_habits')
        .select('habit_id')
        .eq('goal_id', goalId)

      if (error) {
        throw new GoalDomainError(error.message)
      }

      return (data ?? []).map((row) => row.habit_id).sort()
    },

    async fetchGoalForHabit(habitId, userId) {
      return fetchGoalForHabit(supabase, habitId, userId)
    },
  }
}

async function fetchGoal(
  supabase: SupabaseClient<Database>,
  goalId: string,
  userId: string
): Promise<Goal | null> {
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('id', goalId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new GoalDomainError(error.message)
  }

  return data ? mapGoalRowToDomain(data) : null
}

async function fetchGoalForHabit(
  supabase: SupabaseClient<Database>,
  habitId: string,
  userId: string
): Promise<Goal | null> {
  const { data: link, error: linkError } = await supabase
    .from('goal_habits')
    .select('goal_id')
    .eq('habit_id', habitId)
    .maybeSingle()

  if (linkError) {
    throw new GoalDomainError(linkError.message)
  }

  if (!link) {
    return null
  }

  return fetchGoal(supabase, link.goal_id, userId)
}

// Exported for tests that assert visibility policy alignment.
export { isGoalVisibleInActiveLists }
