import { isHabitCadenceExpectedOnDate } from '@/lib/alpha/cadence'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  listVacationOptionalHabitIds,
  type CapacityContext,
} from '@/lib/capacity/resolve-capacity-context'
import type { Database } from '@/lib/database.types'
import { habitOverviewPath } from '@/lib/navigation/habit-routes'

import type { DashboardNavigableSummary } from './dashboard-portfolio-groups'

type HabitRow = Database['public']['Tables']['habits']['Row']

/**
 * Presentation-only: paused vacation Optional habits that should appear in
 * the existing Optional section. Never Expected — capacity/Focus treat them
 * as Hidden.
 */
export function buildVacationOptionalNavigableSummaries(input: {
  summaries: readonly HabitPlatformSummary[]
  habits: readonly HabitRow[]
  activeHabits: readonly HabitRow[]
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
}): DashboardNavigableSummary[] {
  if (!input.capacity) {
    return []
  }

  const optionalIds = new Set(listVacationOptionalHabitIds(input.capacity))
  if (optionalIds.size === 0) {
    return []
  }

  const habitLookup = new Map(input.habits.map((habit) => [habit.id, habit]))
  const knownHabitIds = new Set(input.activeHabits.map((habit) => habit.id))

  return input.summaries.flatMap((summary) => {
    if (!optionalIds.has(summary.habitId)) {
      return []
    }

    const habit = habitLookup.get(summary.habitId)
    if (!habit || habit.is_active === false) {
      return []
    }

    if (!isHabitCadenceExpectedOnDate(habit.archetype_config, input.referenceDate, input.timezone)) {
      return []
    }

    const href = habitOverviewPath(summary.habitId, knownHabitIds)
    return href ? [{ summary, href }] : []
  })
}
