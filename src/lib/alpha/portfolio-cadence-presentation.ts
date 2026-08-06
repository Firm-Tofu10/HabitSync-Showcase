import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import type { GoalHealthSummary } from '@/lib/goals/goal-health'

import type { CapacityContext } from '@/lib/capacity'
import { isHabitCommitmentExpectedToday } from '@/lib/capacity/dashboard-capacity'

import { isHabitCadenceExpectedOnDate } from './cadence'

type HabitRow = Database['public']['Tables']['habits']['Row']

function buildHabitLookup(habits: readonly HabitRow[]): Map<string, HabitRow> {
  return new Map(habits.map((habit) => [habit.id, habit]))
}

export function isHabitExpectedOnDashboardToday(
  habit: Pick<HabitRow, 'id' | 'archetype_config'>,
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
): boolean {
  if (capacity) {
    return isHabitCommitmentExpectedToday({
      habit,
      dateKey,
      timezone,
      capacity,
    })
  }

  return isHabitCadenceExpectedOnDate(habit.archetype_config, dateKey, timezone)
}

export function filterHabitRowsForDashboardToday(
  habits: readonly HabitRow[],
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
): HabitRow[] {
  return habits.filter((habit) =>
    isHabitExpectedOnDashboardToday(habit, dateKey, timezone, capacity)
  )
}

export function filterPlatformSummariesForDashboardToday(
  summaries: readonly HabitPlatformSummary[],
  habits: readonly HabitRow[],
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
): HabitPlatformSummary[] {
  const habitLookup = buildHabitLookup(habits)

  return summaries.filter((summary) => {
    const habit = habitLookup.get(summary.habitId)
    if (!habit) {
      return true
    }
    return isHabitExpectedOnDashboardToday(habit, dateKey, timezone, capacity)
  })
}

function filterGoalHealthForToday(
  health: GoalHealthSummary,
  habitLookup: Map<string, HabitRow>,
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
): GoalHealthSummary {
  const isExpected = (habitId: string) => {
    const habit = habitLookup.get(habitId)
    return habit ? isHabitExpectedOnDashboardToday(habit, dateKey, timezone, capacity) : true
  }

  const memberHabits = health.memberHabits.filter((member) => isExpected(member.habitId))
  const contributingHabits = health.contributingHabits.filter((member) =>
    isExpected(member.habitId)
  )
  const strongestHabits = health.strongestHabits.filter((member) => isExpected(member.habitId))
  const weakestHabits = health.weakestHabits.filter((member) => isExpected(member.habitId))

  const attentionCount = weakestHabits.length > 0 ? health.attentionCount : 0
  const overallStatus =
    weakestHabits.length === 0 && health.overallStatus === 'needs_attention'
      ? 'stable'
      : health.overallStatus

  return {
    ...health,
    memberHabits,
    contributingHabits,
    strongestHabits,
    weakestHabits,
    attentionCount,
    overallStatus,
  }
}

/** Presentation-only view of a goal portfolio for today's dashboard context. */
export function presentGoalPortfolioForToday(
  portfolio: GoalPortfolioSummary,
  habits: readonly HabitRow[],
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
): GoalPortfolioSummary {
  const habitLookup = buildHabitLookup(habits)
  const members = portfolio.members.filter((member) => {
    const habit = habitLookup.get(member.habitId)
    return habit ? isHabitExpectedOnDashboardToday(habit, dateKey, timezone, capacity) : true
  })

  return {
    ...portfolio,
    members,
    previewHabitNames: members.slice(0, 4).map((member) => member.habitName),
    goalHealth: filterGoalHealthForToday(
      portfolio.goalHealth,
      habitLookup,
      dateKey,
      timezone,
      capacity
    ),
  }
}

export function presentGoalDashboardIndexForToday(
  index: {
    summaries: GoalPortfolioSummary[]
    unassignedMembers: GoalPortfolioSummary['members']
  },
  habits: readonly HabitRow[],
  dateKey: string,
  timezone: string,
  capacity?: CapacityContext
) {
  const habitLookup = buildHabitLookup(habits)

  return {
    summaries: index.summaries.map((summary) =>
      presentGoalPortfolioForToday(summary, habits, dateKey, timezone, capacity)
    ),
    unassignedMembers: index.unassignedMembers.filter((member) => {
      const habit = habitLookup.get(member.habitId)
      return habit ? isHabitExpectedOnDashboardToday(habit, dateKey, timezone, capacity) : true
    }),
  }
}
