import type { Database } from '@/lib/database.types'
import { isHabitCadenceExpectedOnDate } from '@/lib/alpha/cadence'

import type { CapacityContext } from './resolve-capacity-context'
import { isHabitExpectationPausedByCapacity } from './resolve-capacity-context'

type HabitRow = Pick<Database['public']['Tables']['habits']['Row'], 'id' | 'archetype_config'>

export function isHabitCadenceExpectedOnDashboardToday(
  habit: HabitRow,
  dateKey: string,
  timezone: string
): boolean {
  return isHabitCadenceExpectedOnDate(habit.archetype_config, dateKey, timezone)
}

/** Whether the habit has an active commitment today — cadence minus capacity pauses. */
export function isHabitCommitmentExpectedToday(input: {
  habit: HabitRow
  dateKey: string
  timezone: string
  capacity?: CapacityContext
}): boolean {
  if (!isHabitCadenceExpectedOnDashboardToday(input.habit, input.dateKey, input.timezone)) {
    return false
  }

  if (input.capacity && isHabitExpectationPausedByCapacity(input.habit.id, input.capacity)) {
    return false
  }

  return true
}

export function filterHabitIdsForDashboardExpectations(
  habitIds: readonly string[],
  capacity?: CapacityContext
): string[] {
  if (!capacity) {
    return [...habitIds]
  }

  return habitIds.filter((habitId) => !isHabitExpectationPausedByCapacity(habitId, capacity))
}
