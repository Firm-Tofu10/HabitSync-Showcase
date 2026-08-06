'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import {
  createSupabaseGoalRepository,
  type Goal,
  type GoalRepository,
} from '@/lib/goals'
import {
  loadGoalsOrganizationState,
  setHabitGoalAssignment,
  swapGoalDisplayOrder,
  type GoalsOrganizationState,
} from '@/lib/goals/organization'
import { supabase } from '@/lib/supabase'

export function useGoalsOrganization(userId: string | null) {
  const [state, setState] = useState<GoalsOrganizationState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const repository = useMemo<GoalRepository>(() => createSupabaseGoalRepository(supabase), [])

  const reload = useCallback(async () => {
    if (!userId) {
      setState(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      setState(await loadGoalsOrganizationState(repository, supabase, userId))
    } catch (loadError) {
      console.error('loadGoalsOrganizationState failed', loadError)
      setError(loadError instanceof Error ? loadError.message : 'Failed to load goals')
      setState(null)
    } finally {
      setLoading(false)
    }
  }, [repository, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  const runMutation = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true)
      setError(null)
      try {
        await action()
        await reload()
      } catch (mutationError) {
        setError(
          mutationError instanceof Error ? mutationError.message : 'Goal operation failed'
        )
      } finally {
        setBusy(false)
      }
    },
    [reload]
  )

  const createGoal = useCallback(
    async (title: string, description?: string) => {
      if (!userId) {
        return
      }
      await runMutation(async () => {
        const nextOrder = (state?.goals.length ?? 0) + (state?.archivedGoals.length ?? 0)
        await repository.create({
          userId,
          title,
          description,
          displayOrder: nextOrder,
        })
      })
    },
    [repository, runMutation, state, userId]
  )

  const updateGoal = useCallback(
    async (goalId: string, input: { title?: string; description?: string | null; displayOrder?: number }) => {
      if (!userId) {
        return
      }
      await runMutation(async () => {
        await repository.update(goalId, userId, input)
      })
    },
    [repository, runMutation, userId]
  )

  const archiveGoal = useCallback(
    async (goalId: string) => {
      if (!userId) {
        return
      }
      await runMutation(async () => {
        await repository.archive(goalId, userId)
      })
    },
    [repository, runMutation, userId]
  )

  const restoreGoal = useCallback(
    async (goal: Goal) => {
      if (!userId || goal.status === 'archived') {
        return
      }
      await runMutation(async () => {
        await repository.transitionStatus(goal.id, userId, 'active')
      })
    },
    [repository, runMutation, userId]
  )

  const moveGoal = useCallback(
    async (goalId: string, direction: 'up' | 'down') => {
      if (!userId || !state) {
        return
      }
      await runMutation(async () => {
        await swapGoalDisplayOrder(repository, userId, state.goals, goalId, direction)
      })
    },
    [repository, runMutation, state, userId]
  )

  const assignHabit = useCallback(
    async (goalId: string, habitId: string, assigned: boolean) => {
      if (!userId) {
        return
      }
      await runMutation(async () => {
        await setHabitGoalAssignment(repository, userId, habitId, goalId, assigned)
      })
    },
    [repository, runMutation, userId]
  )

  return {
    state,
    loading,
    error,
    busy,
    reload,
    createGoal,
    updateGoal,
    archiveGoal,
    restoreGoal,
    moveGoal,
    assignHabit,
  }
}
