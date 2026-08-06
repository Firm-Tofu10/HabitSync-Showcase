import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { Database } from '@/lib/database.types'
import type { CapacityContext } from '@/lib/capacity'
import {
  isHabitCadenceExpectedOnDashboardToday,
  isHabitExpectationPausedByCapacity,
} from '@/lib/capacity'

import { isHabitExpectedOnDashboardToday } from '@/lib/alpha/portfolio-cadence-presentation'

import { habitHasDashboardActivity } from './dashboard-habit-card'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type DashboardPortfolioGroupId = 'active_today' | 'recently_active' | 'new_habits'

export type DashboardPortfolioGroup = {
  id: DashboardPortfolioGroupId
  title: string
  description: string
}

export const DASHBOARD_PORTFOLIO_GROUPS: readonly DashboardPortfolioGroup[] = [
  {
    id: 'active_today',
    title: 'Active Today',
    description: 'Expectation windows that still need attention today.',
  },
  {
    id: 'recently_active',
    title: 'Recently Active',
    description: 'Healthy habits with recent activity — maintain momentum.',
  },
  {
    id: 'new_habits',
    title: 'New Habits',
    description: 'Little or no history yet — start building your streak.',
  },
] as const

export function hasDashboardLoggedToday(
  summary: HabitPlatformSummary,
  referenceDate: string
): boolean {
  return summary.habitConsistency.lastActiveDate === referenceDate
}

/** Checkoff Habit Day answered (Yes or No) — distinct from successful completion. */
export function hasDashboardCheckoffAnsweredToday(
  summary: HabitPlatformSummary,
  referenceDate: string
): boolean {
  if (summary.archetypeId !== 'custom') {
    return hasDashboardLoggedToday(summary, referenceDate)
  }

  if (summary.checkoffDayOutcome === 'yes' || summary.checkoffDayOutcome === 'no') {
    return true
  }

  // Backward-compatible when summary was built without checkoffDayOutcome.
  return hasDashboardLoggedToday(summary, referenceDate)
}

export function classifyDashboardPortfolioGroup(
  summary: HabitPlatformSummary,
  habit: HabitRow,
  referenceDate: string,
  timezone: string,
  capacity?: CapacityContext
): DashboardPortfolioGroupId {
  if (
    capacity &&
    isHabitExpectationPausedByCapacity(habit.id, capacity)
  ) {
    return 'recently_active'
  }

  if (!habitHasDashboardActivity(summary)) {
    return 'new_habits'
  }

  const expectedToday = capacity
    ? isHabitExpectedOnDashboardToday(habit, referenceDate, timezone, capacity)
    : isHabitCadenceExpectedOnDashboardToday(habit, referenceDate, timezone)
  const resolvedToday = hasDashboardCheckoffAnsweredToday(summary, referenceDate)

  if (expectedToday && !resolvedToday) {
    return 'active_today'
  }

  return 'recently_active'
}

export type DashboardNavigableSummary = {
  summary: HabitPlatformSummary
  href: string
}

export function groupDashboardNavigableSummaries(
  items: readonly DashboardNavigableSummary[],
  habits: readonly HabitRow[],
  referenceDate: string,
  timezone: string,
  capacity?: CapacityContext
): Record<DashboardPortfolioGroupId, DashboardNavigableSummary[]> {
  const habitLookup = new Map(habits.map((habit) => [habit.id, habit]))
  const grouped: Record<DashboardPortfolioGroupId, DashboardNavigableSummary[]> = {
    active_today: [],
    recently_active: [],
    new_habits: [],
  }

  for (const item of items) {
    const habit = habitLookup.get(item.summary.habitId)
    if (!habit) {
      grouped.new_habits.push(item)
      continue
    }

    const groupId = classifyDashboardPortfolioGroup(
      item.summary,
      habit,
      referenceDate,
      timezone,
      capacity
    )
    grouped[groupId].push(item)
  }

  return grouped
}
