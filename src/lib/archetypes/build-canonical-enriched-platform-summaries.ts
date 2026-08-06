/**
 * Canonical HabitPlatformSummary pipeline shared by Dashboard and Goals.
 *
 * Order (authoritative — matches GlobalDashboardView):
 *   Capacity → buildAllHabitPlatformSummaries → Habit Day outcomes → AF enrich
 *
 * Consumers compose Focus / Goal Health from the result. They must not rebuild
 * capacity-blind summaries or re-apply these enrichments.
 */

import type { SupabaseClient } from '@supabase/supabase-js'

import { fetchLogsForDisplay } from '@/lib/analytics/fetch-sessions'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import type { Database } from '@/lib/database.types'
import { enrichPlatformSummariesWithAlternativeFulfillment } from '@/lib/habits/apply-alternative-fulfillment-to-summaries'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { enrichPlatformSummariesWithHabitDayOutcomes } from '@/lib/presentation/habit-day-not-today'

import {
  buildAllHabitPlatformSummaries,
  type HabitPlatformSummary,
} from './platform-analytics'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type CanonicalEnrichedPlatformSummariesResult = {
  summaries: HabitPlatformSummary[]
  logsByHabitId: Map<string, LogDisplayRecord[]>
}

/**
 * Build capacity-aware, Habit Day– and AF-enriched platform summaries.
 * Capacity must already be resolved (habitGoalMap wired) before calling.
 */
export async function buildCanonicalEnrichedPlatformSummaries(input: {
  supabase: SupabaseClient<Database>
  habits: readonly HabitRow[]
  referenceDate: string
  capacity: CapacityContext
  relationships: readonly HabitRelationship[]
}): Promise<CanonicalEnrichedPlatformSummariesResult> {
  const habits = [...input.habits]

  const [platformSummaries, logsByHabitId] = await Promise.all([
    buildAllHabitPlatformSummaries(
      input.supabase,
      habits,
      input.referenceDate,
      input.capacity
    ),
    (async () => {
      const map = new Map<string, LogDisplayRecord[]>()
      await Promise.all(
        habits.map(async (habit) => {
          map.set(habit.id, await fetchLogsForDisplay(input.supabase, habit.id))
        })
      )
      return map
    })(),
  ])

  const enrichedWithOutcomes = enrichPlatformSummariesWithHabitDayOutcomes({
    summaries: platformSummaries,
    logsByHabitId,
    referenceDate: input.referenceDate,
  })

  const summaries = enrichPlatformSummariesWithAlternativeFulfillment({
    summaries: enrichedWithOutcomes,
    habits,
    relationships: input.relationships,
    logsByHabitId,
    referenceDate: input.referenceDate,
    capacity: input.capacity,
  })

  return { summaries, logsByHabitId }
}
