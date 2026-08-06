import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { isHabitExpectedOnDashboardToday } from '@/lib/alpha/portfolio-cadence-presentation'
import type { CapacityContext } from '@/lib/capacity'
import type { Database } from '@/lib/database.types'
import type { GoalDashboardIndex, GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import {
  selectTodaysFocusNavigableSummaries,
  TODAYS_FOCUS_MAX,
  TODAYS_FOCUS_MIN,
} from '@/lib/focus'

import {
  classifyDashboardPortfolioGroup,
  type DashboardNavigableSummary,
  type DashboardPortfolioGroupId,
} from './dashboard-portfolio-groups'

export { TODAYS_FOCUS_MIN, TODAYS_FOCUS_MAX }

export type DashboardGoalSectionModel = {
  portfolio: GoalPortfolioSummary
  habits: DashboardNavigableSummary[]
  expectedTodayCount: number
}

type HabitRow = Database['public']['Tables']['habits']['Row']

function habitLookup(habits: readonly HabitRow[]): Map<string, HabitRow> {
  return new Map(habits.map((habit) => [habit.id, habit]))
}

function compareNavigableSummaries(
  left: DashboardNavigableSummary,
  right: DashboardNavigableSummary
): number {
  return left.summary.habitName.localeCompare(right.summary.habitName)
}

/**
 * Select remaining Today's Focus habits via Focus Engine v2.
 */
export function selectTodaysFocusHabits(input: {
  navigableSummaries: readonly DashboardNavigableSummary[]
  groupedSummaries: Record<DashboardPortfolioGroupId, DashboardNavigableSummary[]>
  goalIndex: GoalDashboardIndex | null
  habits: readonly HabitRow[]
  relationships?: readonly HabitRelationship[]
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
}): DashboardNavigableSummary[] {
  return selectTodaysFocusNavigableSummaries({
    navigableSummaries: input.navigableSummaries,
    goalIndex: input.goalIndex,
    habits: input.habits,
    relationships: input.relationships ?? [],
    referenceDate: input.referenceDate,
    timezone: input.timezone,
    capacity: input.capacity,
  })
}

export function buildDashboardGoalSections(input: {
  goalPortfolios: readonly GoalPortfolioSummary[]
  todayGoalPortfolios?: readonly GoalPortfolioSummary[]
  navigableSummaries: readonly DashboardNavigableSummary[]
  habits: readonly HabitRow[]
  referenceDate: string
  timezone: string
  capacity?: CapacityContext
}): DashboardGoalSectionModel[] {
  const navigableByHabitId = new Map(
    input.navigableSummaries.map((item) => [item.summary.habitId, item])
  )
  const lookup = habitLookup(input.habits)
  const todayByGoalId = new Map(
    (input.todayGoalPortfolios ?? []).map((portfolio) => [portfolio.goal.id, portfolio])
  )

  return input.goalPortfolios.map((portfolio) => {
    const displayPortfolio = todayByGoalId.get(portfolio.goal.id) ?? portfolio
    const habits = portfolio.members
      .filter((member) => member.isActive)
      .map((member) => navigableByHabitId.get(member.habitId))
      .filter((item): item is DashboardNavigableSummary => Boolean(item))
      .sort(compareNavigableSummaries)

    const expectedTodayCount = portfolio.members.filter((member) => {
      if (!member.isActive) {
        return false
      }
      const habit = lookup.get(member.habitId)
      return habit
        ? isHabitExpectedOnDashboardToday(
            habit,
            input.referenceDate,
            input.timezone,
            input.capacity
          )
        : false
    }).length

    return {
      portfolio: {
        ...portfolio,
        goalHealth: displayPortfolio.goalHealth,
      },
      habits,
      expectedTodayCount,
    }
  })
}

export function buildUnassignedDashboardHabits(input: {
  unassignedMembers: GoalDashboardIndex['unassignedMembers']
  navigableSummaries: readonly DashboardNavigableSummary[]
}): DashboardNavigableSummary[] {
  const navigableByHabitId = new Map(
    input.navigableSummaries.map((item) => [item.summary.habitId, item])
  )

  return input.unassignedMembers
    .filter((member) => member.isActive)
    .map((member) => navigableByHabitId.get(member.habitId))
    .filter((item): item is DashboardNavigableSummary => Boolean(item))
    .sort(compareNavigableSummaries)
}

export function isFocusCandidate(
  summary: HabitPlatformSummary,
  habit: HabitRow,
  referenceDate: string,
  timezone: string
): boolean {
  const groupId = classifyDashboardPortfolioGroup(summary, habit, referenceDate, timezone)
  return groupId === 'active_today' || groupId === 'new_habits'
}
