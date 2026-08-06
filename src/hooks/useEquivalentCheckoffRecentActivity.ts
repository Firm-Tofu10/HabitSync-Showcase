'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import type { LogDisplayRecord } from '@/lib/analytics/types'
import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import type { Database } from '@/lib/database.types'
import {
  hasEquivalentHabitRelationships,
  listEquivalentHabitIds,
} from '@/lib/presentation/equivalent-habit-relationships'
import {
  buildEquivalentRecentActivityDateGroups,
  buildRecentActivityForArchetype,
  groupRecentActivityByDate,
  type RecentActivityDateGroup,
} from '@/lib/presentation/recent-activity-timeline'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { listAlternativeFulfillmentClusterMembers } from '@/lib/habits/alternative-fulfillment'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

export function useEquivalentCheckoffRecentActivity(input: {
  habit: HabitRow | null
  habits: HabitRow[]
  logs: LogDisplayRecord[]
  userId: string | undefined
  currentHabitDay?: string
  analyticsLoading: boolean
}): {
  groups: RecentActivityDateGroup[]
  includesEquivalentActivity: boolean
  loading: boolean
  relationships: HabitRelationship[]
  siblingLogsByHabitId: Map<string, LogDisplayRecord[]>
  reloadEquivalentActivity: () => Promise<void>
} {
  const [relationships, setRelationships] = useState<HabitRelationship[]>([])
  const [siblingLogsByHabitId, setSiblingLogsByHabitId] = useState<
    Map<string, LogDisplayRecord[]>
  >(new Map())
  const [relationshipLoading, setRelationshipLoading] = useState(false)

  const reloadEquivalentActivity = useCallback(async () => {
    if (!input.userId || !input.habit) {
      setRelationships([])
      setSiblingLogsByHabitId(new Map())
      return
    }

    setRelationshipLoading(true)
    try {
      const repository = createSupabaseHabitRelationshipRepository(supabase)
      const nextRelationships = await repository.listForUser(input.userId)
      setRelationships(nextRelationships)

      const equivalentIds = listEquivalentHabitIds(input.habit.id, nextRelationships)
      const alternativeIds = listAlternativeFulfillmentClusterMembers(
        input.habit.id,
        nextRelationships
      )
      const siblingIds = [...new Set([...equivalentIds, ...alternativeIds])].filter(
        (habitId) => habitId !== input.habit!.id
      )

      if (siblingIds.length === 0) {
        setSiblingLogsByHabitId(new Map())
        return
      }

      const entries = await Promise.all(
        siblingIds.map(async (habitId) => {
          const logs = await fetchLogsForDisplay(supabase, habitId)
          return [habitId, logs] as const
        })
      )

      setSiblingLogsByHabitId(new Map(entries))
    } finally {
      setRelationshipLoading(false)
    }
  }, [input.habit, input.userId])

  useEffect(() => {
    void reloadEquivalentActivity()
  }, [reloadEquivalentActivity])

  const includesEquivalentActivity = useMemo(() => {
    if (!input.habit) {
      return false
    }
    return hasEquivalentHabitRelationships(input.habit.id, relationships)
  }, [input.habit, relationships])

  const groups = useMemo(() => {
    if (!input.habit) {
      return []
    }

    if (!includesEquivalentActivity) {
      const items = buildRecentActivityForArchetype({
        archetypeId: 'custom',
        logs: input.logs,
      })
      return groupRecentActivityByDate(items, input.currentHabitDay)
    }

    const logsByHabitId = new Map<string, readonly LogDisplayRecord[]>()
    logsByHabitId.set(input.habit.id, input.logs)
    for (const [habitId, logs] of siblingLogsByHabitId.entries()) {
      logsByHabitId.set(habitId, logs)
    }

    const habitNameById = new Map(input.habits.map((habit) => [habit.id, habit.name]))

    return buildEquivalentRecentActivityDateGroups({
      habitId: input.habit.id,
      relationships,
      logsByHabitId,
      habitNameById,
      currentHabitDay: input.currentHabitDay,
    })
  }, [
    includesEquivalentActivity,
    input.currentHabitDay,
    input.habit,
    input.habits,
    input.logs,
    relationships,
    siblingLogsByHabitId,
  ])

  return {
    groups,
    includesEquivalentActivity,
    loading: input.analyticsLoading || relationshipLoading,
    relationships,
    siblingLogsByHabitId,
    reloadEquivalentActivity,
  }
}
