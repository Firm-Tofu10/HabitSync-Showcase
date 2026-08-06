import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'

import type { CompletionGroupProtection, ExpectationHealthInput } from './expectation-health'

export type BuildExpectationHealthInputParams = {
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeConfig: unknown
  referenceDate: string
  activeDaysThisWeek: number
  weekCount?: number
  weeklyStudyMinutes?: number
  completionRate7d?: number
  activeToday?: boolean
  completionGroupProtection?: CompletionGroupProtection
}

/**
 * Builds expectation context for Habit Health v2 from platform orchestration data.
 */
export function buildExpectationHealthInput(
  params: BuildExpectationHealthInputParams
): ExpectationHealthInput {
  const expectation = resolveHabitExpectation(params.archetypeConfig, params.habitName)

  const progressCount =
    params.archetypeId === 'learning'
      ? params.activeDaysThisWeek
      : (params.weekCount ?? params.activeDaysThisWeek)

  return {
    expectation,
    progressCount,
    weeklyStudyMinutes: params.weeklyStudyMinutes,
    completionRate7d: params.completionRate7d,
    activeToday: params.activeToday,
    completionGroupProtection: params.completionGroupProtection,
  }
}
