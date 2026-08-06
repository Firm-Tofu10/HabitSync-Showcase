import {
  filterPlatformSummariesForDashboardToday,
} from '@/lib/alpha/portfolio-cadence-presentation'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CapacityContext } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import { composeTodaysFocus, type TodaysFocusPresentation } from '@/lib/focus'
import type { GoalDashboardIndex } from '@/lib/goals/goal-dashboard'
import { filterSummariesForActiveHabits } from '@/lib/habits/habit-dashboard-eligibility'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { habitOverviewPath } from '@/lib/navigation/habit-routes'

import type { DashboardNavigableSummary } from './dashboard-portfolio-groups'
import { buildVacationOptionalNavigableSummaries } from './vacation-optional-presentation'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type DashboardFocusPipelineInput = {
  summaries: readonly HabitPlatformSummary[]
  habits: readonly HabitRow[]
  activeHabits: readonly HabitRow[]
  goalIndex: GoalDashboardIndex | null
  relationships: readonly HabitRelationship[]
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
}

export type DashboardFocusPipelineResult = {
  todaySummaries: HabitPlatformSummary[]
  navigableSummaries: DashboardNavigableSummary[]
  /** Capacity-paused habits surfaced only in Optional (presentation). */
  vacationOptionalNavigable: DashboardNavigableSummary[]
  todaysFocusPresentation: TodaysFocusPresentation
}

/**
 * Pure dashboard focus assembly — mirrors GlobalDashboardView useMemo chain.
 * Single entry point for summaries → composeTodaysFocus().
 */
export function assembleDashboardFocusPipeline(
  input: DashboardFocusPipelineInput
): DashboardFocusPipelineResult {
  const todaySummaries = filterSummariesForActiveHabits(
    filterPlatformSummariesForDashboardToday(
      input.summaries,
      input.habits,
      input.referenceDate,
      input.timezone,
      input.capacity
    ),
    input.habits
  )

  const knownHabitIds = new Set(input.activeHabits.map((habit) => habit.id))

  const navigableSummaries = todaySummaries.flatMap((summary) => {
    const href = habitOverviewPath(summary.habitId, knownHabitIds)
    return href ? [{ summary, href }] : []
  })

  const vacationOptionalNavigable = buildVacationOptionalNavigableSummaries({
    summaries: input.summaries,
    habits: input.habits,
    activeHabits: input.activeHabits,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    capacity: input.capacity,
  })

  const todaysFocusPresentation = composeTodaysFocus({
    navigableSummaries,
    goalIndex: input.goalIndex,
    habits: input.activeHabits,
    relationships: input.relationships,
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    capacity: input.capacity,
  })

  return {
    todaySummaries,
    navigableSummaries,
    vacationOptionalNavigable,
    todaysFocusPresentation,
  }
}
