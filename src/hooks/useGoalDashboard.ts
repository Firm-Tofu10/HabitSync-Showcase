'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import { useCapacityEvents } from '@/hooks/useCapacityEvents'
import { buildCanonicalEnrichedPlatformSummaries } from '@/lib/archetypes/build-canonical-enriched-platform-summaries'
import type { Database } from '@/lib/database.types'
import { createSupabaseGoalRepository } from '@/lib/goals'
import {
  composeGoalDashboardIndex,
  type GoalDashboardIndex,
  type GoalPortfolioSummary,
} from '@/lib/goals/goal-dashboard'
import { loadGoalsOrganizationState } from '@/lib/goals/organization'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type GoalDashboardState = {
  index: GoalDashboardIndex
  habitRows: HabitRow[]
  referenceDate: string
}

/**
 * Goal dashboard orchestration. Must be called under Personalization → CTRB
 * (authenticated Goals tree). Temporal values come from Canonical Temporal Context.
 *
 * Platform summaries use the same canonical pipeline as Dashboard
 * (`buildCanonicalEnrichedPlatformSummaries`): Capacity → builders → Habit Day → AF.
 */
export function useGoalDashboard(userId: string | null) {
  const [state, setState] = useState<GoalDashboardState | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const temporal = useCanonicalTemporalContext()
  const evaluationReferenceDate = temporal.evaluationReferenceDate
  const { buildContext: buildCapacityContext } = useCapacityEvents(
    userId,
    temporal.capacityReferenceDate
  )

  const repository = useMemo(() => createSupabaseGoalRepository(supabase), [])
  const relationshipRepository = useMemo(
    () => createSupabaseHabitRelationshipRepository(supabase),
    []
  )

  const reload = useCallback(async () => {
    if (!userId) {
      setState(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    try {
      const [organization, { data: habitRows, error: habitsError }, relationships] =
        await Promise.all([
          loadGoalsOrganizationState(repository, supabase, userId),
          supabase.from('habits').select('*').eq('user_id', userId).order('name'),
          relationshipRepository.listForUser(userId),
        ])

      if (habitsError) {
        throw new Error(habitsError.message)
      }

      const habits = habitRows ?? []
      const capacity = buildCapacityContext(organization.habitGoalMap)

      const { summaries: platformSummaries } = await buildCanonicalEnrichedPlatformSummaries({
        supabase,
        habits,
        referenceDate: evaluationReferenceDate,
        capacity,
        relationships,
      })

      const referenceDate =
        platformSummaries[0]?.habitHealth.referenceDate ?? evaluationReferenceDate

      const index = composeGoalDashboardIndex({
        goals: organization.goals,
        habitRows: habits,
        habitGoalMap: organization.habitGoalMap,
        platformSummaries,
        referenceDate: evaluationReferenceDate,
        capacity,
      })

      setState({ index, habitRows: habits, referenceDate })
    } catch (loadError) {
      console.error('useGoalDashboard reload failed', loadError)
      setError(loadError instanceof Error ? loadError.message : 'Failed to load goal dashboard')
      setState(null)
    } finally {
      setLoading(false)
    }
  }, [
    repository,
    relationshipRepository,
    userId,
    evaluationReferenceDate,
    buildCapacityContext,
  ])

  useEffect(() => {
    void reload()
  }, [reload])

  const getGoalPortfolio = useCallback(
    (goalId: string): GoalPortfolioSummary | null => {
      if (!state) {
        return null
      }
      return state.index.summaries.find((summary) => summary.goal.id === goalId) ?? null
    },
    [state]
  )

  return {
    state,
    loading,
    error,
    reload,
    getGoalPortfolio,
  }
}
