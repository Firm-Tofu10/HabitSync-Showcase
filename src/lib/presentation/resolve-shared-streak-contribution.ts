/**
 * Compose shared-streak contribution for an Alternative Fulfillment cluster —
 * activity composition inside the current shared streak (presentation only).
 *
 * Aggregation strategy selects how streak periods are identified and what
 * counts as an activity unit. Consistency owns the streak/window walks;
 * this module only tallies member activity inside those periods.
 *
 * - `days`: Active Streak on pooled dates; composition = successful days per
 *   member that fall inside the streak date set.
 * - `sessions`: canonical expectation windows with pooled session counts;
 *   composition = successful sessions per member inside those windows.
 */
import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  collectCanonicalStreakWindows,
  collectConsistencyStreakDateKeys,
  evaluateExpectationWindowsFromProgress,
  type ConsistencyStreakOptions,
  type ExpectationWindowEvaluation,
  type ExpectationWindowFrequency,
} from '@/lib/consistency'
import type { Database } from '@/lib/database.types'
import type { AlternativeFulfillmentAggregationType } from '@/lib/habits/alternative-fulfillment'
import { resolveAlternativeFulfillmentPooledDateKeys } from '@/lib/habits/alternative-fulfillment'
import { filterCheckoffSuccessfulLogs } from '@/lib/habits/checkoff-completion-outcome'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { extractTrainingDates, getSessionDate } from '@/lib/human-performance/training-dates'

import {
  buildSharedStreakContributionBreakdown,
  type SharedStreakContributionBreakdown,
} from './shared-streak-contribution'

type HabitRow = Database['public']['Tables']['habits']['Row']

function resolveSessionWindowFrequency(
  frequency: string
): ExpectationWindowFrequency | null {
  if (frequency === 'daily') {
    return 'daily'
  }
  if (frequency === 'weekly' || frequency === 'workdays') {
    return 'weekly'
  }
  return null
}

function memberSuccessfulLogs(
  habitId: string,
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
): LogDisplayRecord[] {
  return filterCheckoffSuccessfulLogs([...(logsByHabitId.get(habitId) ?? [])])
}

function countSuccessfulSessionsInRange(
  logs: readonly LogDisplayRecord[],
  windowStart: string,
  windowEnd: string
): number {
  return logs.filter((log) => {
    const date = getSessionDate(log)
    return date >= windowStart && date <= windowEnd
  }).length
}

function countActivityAcrossWindows(
  logs: readonly LogDisplayRecord[],
  windows: readonly ExpectationWindowEvaluation[]
): number {
  return windows.reduce(
    (total, window) =>
      total + countSuccessfulSessionsInRange(logs, window.windowStart, window.windowEnd),
    0
  )
}

function resolveDaysContribution(input: {
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  vacationDateKeys?: string[]
  streakOptions?: Pick<ConsistencyStreakOptions, 'requireToday' | 'maxFallbackGapDays'>
}): SharedStreakContributionBreakdown | null {
  const pooledDateKeys = resolveAlternativeFulfillmentPooledDateKeys({
    memberHabits: input.memberHabits,
    logsByHabitId: input.logsByHabitId,
  })

  const streakDateKeys = collectConsistencyStreakDateKeys(pooledDateKeys, {
    referenceDate: input.referenceDate,
    vacationDateKeys: input.vacationDateKeys,
    requireToday: input.streakOptions?.requireToday,
    maxFallbackGapDays: input.streakOptions?.maxFallbackGapDays,
  })

  if (streakDateKeys.length === 0) {
    return null
  }

  const streakDateSet = new Set(streakDateKeys)

  return buildSharedStreakContributionBreakdown({
    sharedStreakLength: streakDateKeys.length,
    periodUnit: 'day',
    activityUnit: 'day',
    members: input.memberHabits.map((habit) => {
      const memberDates = extractTrainingDates(
        memberSuccessfulLogs(habit.id, input.logsByHabitId)
      )
      const activityCount = memberDates.filter((date) => streakDateSet.has(date)).length
      return {
        habitId: habit.id,
        habitName: habit.name,
        activityCount,
      }
    }),
  })
}

function resolveSessionsContribution(input: {
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  vacationDateKeys?: string[]
}): SharedStreakContributionBreakdown | null {
  const referenceHabit = input.memberHabits[0]
  if (!referenceHabit) {
    return null
  }

  const expectation = resolveHabitExpectation(
    referenceHabit.archetype_config,
    referenceHabit.name
  )
  const frequency = resolveSessionWindowFrequency(expectation.frequency)
  if (!frequency) {
    return null
  }

  const memberLogs = input.memberHabits.map((habit) => ({
    habit,
    logs: memberSuccessfulLogs(habit.id, input.logsByHabitId),
  }))
  const pooledLogs = memberLogs.flatMap((entry) => entry.logs)

  const earliestCandidates = pooledLogs
    .map((log) => getSessionDate(log))
    .filter((date) => date && date <= input.referenceDate)
    .sort((left, right) => left.localeCompare(right))
  const vacationEarliest = [...(input.vacationDateKeys ?? [])]
    .filter((date) => date && date <= input.referenceDate)
    .sort((left, right) => left.localeCompare(right))[0]
  const earliestAnchor =
    [earliestCandidates[0], vacationEarliest].filter(Boolean).sort((a, b) =>
      (a as string).localeCompare(b as string)
    )[0] ?? null

  if (!earliestAnchor) {
    return null
  }

  const windows = evaluateExpectationWindowsFromProgress({
    options: {
      referenceDate: input.referenceDate,
      frequency,
      targetCount: expectation.targetCount,
      vacationDateKeys: input.vacationDateKeys,
    },
    earliestAnchor,
    getProgressCount: (windowStart, evalEnd) =>
      countSuccessfulSessionsInRange(pooledLogs, windowStart, evalEnd),
  })

  const streakWindows = collectCanonicalStreakWindows(windows)
  if (streakWindows.length === 0) {
    return null
  }

  return buildSharedStreakContributionBreakdown({
    sharedStreakLength: streakWindows.length,
    periodUnit: frequency === 'weekly' ? 'week' : 'day',
    activityUnit: 'session',
    members: memberLogs.map(({ habit, logs }) => ({
      habitId: habit.id,
      habitName: habit.name,
      activityCount: countActivityAcrossWindows(logs, streakWindows),
    })),
  })
}

/**
 * Strategy-aware contribution resolver — call from AF enrichment for any
 * supported aggregation type. Returns null when unsupported or no streak.
 */
export function resolveSharedStreakContributionForCluster(input: {
  memberHabits: readonly HabitRow[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  aggregationType: AlternativeFulfillmentAggregationType
  vacationDateKeys?: string[]
  streakOptions?: Pick<ConsistencyStreakOptions, 'requireToday' | 'maxFallbackGapDays'>
}): SharedStreakContributionBreakdown | null {
  if (input.memberHabits.length < 2) {
    return null
  }

  switch (input.aggregationType) {
    case 'days':
      return resolveDaysContribution(input)
    case 'sessions':
      return resolveSessionsContribution(input)
    case 'minutes':
      return null
    default:
      return null
  }
}
