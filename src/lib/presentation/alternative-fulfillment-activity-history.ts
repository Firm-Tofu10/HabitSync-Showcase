/**
 * Presentation-only history models for checkoff habits — Alternative Fulfillment
 * clusters and solo Outcome Logging habits (e.g. On Time to Work).
 *
 * Aggregates existing checkoff logs into visualization models so overview pages
 * can validate streak continuity. Does not call the Consistency Engine or change
 * AF enrichment / contribution totals.
 */

import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  filterCheckoffSuccessfulLogs,
  resolveLatestCheckoffOutcomeByDate,
} from '@/lib/habits/checkoff-completion-outcome'
import {
  buildConsistencyCalendar,
  buildMultiSeriesDailyTrend,
  type HeatmapSeries,
  type TrendSeries,
} from '@/lib/visualization'
import {
  addDays,
  parseISODate,
  toISODate,
  weekdayMonday0,
} from '@/lib/visualization/utils/date'

export type AlternativeFulfillmentHistoryMember = {
  habitId: string
  habitName: string
}

export type AlternativeFulfillmentActivityHistory = {
  /** Per-habit (or Yes/No) sessions by calendar day (gap-filled). */
  activityTimeline: TrendSeries
  /** Per-habit successful sessions by week start (gap-filled). */
  weeklyActivity: TrendSeries
  /** Pooled successful dates across the cluster (or solo habit). */
  consistencyCalendar: HeatmapSeries
}

function countSuccessfulSessionsByDate(
  logs: readonly LogDisplayRecord[]
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const log of filterCheckoffSuccessfulLogs(logs)) {
    if (!log.date) {
      continue
    }
    counts.set(log.date, (counts.get(log.date) ?? 0) + 1)
  }
  return counts
}

function countOutcomeDaysByDate(
  logs: readonly LogDisplayRecord[],
  outcome: 'yes' | 'no'
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const [date, dayOutcome] of resolveLatestCheckoffOutcomeByDate(logs)) {
    if (dayOutcome === outcome) {
      counts.set(date, 1)
    }
  }
  return counts
}

function startOfWeekMonday(dateKey: string): string | null {
  const parsed = parseISODate(dateKey)
  if (!parsed) {
    return null
  }
  return toISODate(addDays(parsed, -weekdayMonday0(parsed)))
}

function countSuccessfulSessionsByWeek(
  logs: readonly LogDisplayRecord[]
): Map<string, number> {
  const counts = new Map<string, number>()
  for (const log of filterCheckoffSuccessfulLogs(logs)) {
    const weekStart = startOfWeekMonday(log.date)
    if (!weekStart) {
      continue
    }
    counts.set(weekStart, (counts.get(weekStart) ?? 0) + 1)
  }
  return counts
}

function buildWeekStartsThroughReference(
  referenceDate: string,
  weeks: number
): string[] {
  const reference = parseISODate(referenceDate)
  if (!reference) {
    return []
  }
  const referenceWeekStart = addDays(reference, -weekdayMonday0(reference))
  const starts: string[] = []
  for (let offset = weeks - 1; offset >= 0; offset -= 1) {
    starts.push(toISODate(addDays(referenceWeekStart, -offset * 7)))
  }
  return starts
}

function buildSoloDailySeries(logs: readonly LogDisplayRecord[]): Array<{
  id: string
  label: string
  dailyTotals: Map<string, number>
}> {
  return [
    {
      id: 'checkoff-yes',
      label: 'Yes',
      dailyTotals: countOutcomeDaysByDate(logs, 'yes'),
    },
    {
      id: 'checkoff-no',
      label: 'No',
      dailyTotals: countOutcomeDaysByDate(logs, 'no'),
    },
  ]
}

/**
 * Build overview visualization models for an AF cluster or a solo checkoff habit
 * from already-loaded logs.
 */
export function buildAlternativeFulfillmentActivityHistory(input: {
  members: readonly AlternativeFulfillmentHistoryMember[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
  /** Trailing calendar weeks for gap-filled charts (default 12). */
  weeks?: number
  clusterLabel?: string
}): AlternativeFulfillmentActivityHistory | null {
  if (input.members.length < 1) {
    return null
  }

  const weeks = Math.max(1, input.weeks ?? 12)
  const isSolo = input.members.length === 1
  const members = [...input.members].sort((left, right) =>
    left.habitName.localeCompare(right.habitName)
  )
  const habitLabel =
    input.clusterLabel ??
    (isSolo ? members[0]!.habitName : 'related habits')

  const dailySeries = isSolo
    ? buildSoloDailySeries(input.logsByHabitId.get(members[0]!.habitId) ?? [])
    : members.map((member) => ({
        id: member.habitId,
        label: member.habitName,
        dailyTotals: countSuccessfulSessionsByDate(
          input.logsByHabitId.get(member.habitId) ?? []
        ),
      }))

  const weeklySeries = members.map((member) => {
    const byWeek = countSuccessfulSessionsByWeek(
      input.logsByHabitId.get(member.habitId) ?? []
    )
    const filled = new Map<string, number>()
    for (const weekStart of buildWeekStartsThroughReference(input.referenceDate, weeks)) {
      filled.set(weekStart, byWeek.get(weekStart) ?? 0)
    }
    return {
      id: member.habitId,
      label: isSolo ? 'Successful days' : member.habitName,
      dailyTotals: filled,
    }
  })

  const pooledDates = members.flatMap((member) =>
    filterCheckoffSuccessfulLogs(input.logsByHabitId.get(member.habitId) ?? []).map(
      (log) => log.date
    )
  )

  return {
    activityTimeline: buildMultiSeriesDailyTrend(dailySeries, {
      id: isSolo ? 'checkoff-activity-timeline' : 'af-shared-activity-timeline',
      title: isSolo ? 'Activity Timeline' : 'Shared Activity Timeline',
      question: isSolo
        ? `Which days were Yes or No for ${habitLabel}?`
        : `Which days had activity for ${habitLabel}?`,
      unit: isSolo ? 'days' : 'sessions',
      archetypeId: 'custom',
      referenceDate: input.referenceDate,
      weeks,
      fillGaps: true,
    }),
    weeklyActivity: buildMultiSeriesDailyTrend(weeklySeries, {
      id: isSolo ? 'checkoff-weekly-activity' : 'af-shared-weekly-activity',
      title: 'Weekly Activity',
      question: isSolo
        ? `How many successful days did ${habitLabel} log each week?`
        : `How did ${habitLabel} fill each week?`,
      unit: 'sessions',
      archetypeId: 'custom',
      fillGaps: false,
    }),
    consistencyCalendar: buildConsistencyCalendar(pooledDates, {
      id: isSolo ? 'checkoff-consistency-calendar' : 'af-shared-consistency-calendar',
      title: isSolo ? 'Consistency Calendar' : 'Shared Consistency Calendar',
      question: isSolo
        ? 'Where are the gaps in successful days?'
        : 'Where are the gaps in shared activity?',
      referenceDate: input.referenceDate,
      weeks,
      archetypeId: 'custom',
    }),
  }
}
