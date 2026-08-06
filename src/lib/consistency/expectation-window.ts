/**
 * Expectation window utilities — Consistency Contract C2.
 *
 * "The engine evaluates windows, not habits." A window is a bounded evaluation
 * period derived from an expectation's configured cadence (daily, weekly,
 * monthly). This module only computes window *boundaries* — whether a window
 * was satisfied is decided by `expectation-streak.ts` using evidence counts and
 * the shared `isExpectationWindowSatisfied` predicate.
 *
 * All date math is UTC-safe, matching `streak.ts` and `calendar-week.ts`.
 */
import { getCalendarWeekRange } from './calendar-week'
import { shiftDateKey } from './streak'

export type ExpectationWindowFrequency = 'daily' | 'weekly' | 'monthly'

export type ExpectationWindowRange = {
  /** Stable, sortable identity for the window (day: the date; week: week start; month: YYYY-MM). */
  windowKey: string
  windowStart: string
  windowEnd: string
}

function startOfMonthKey(dateKey: string): string {
  return `${dateKey.slice(0, 7)}-01`
}

function endOfMonthKey(dateKey: string): string {
  const year = Number(dateKey.slice(0, 4))
  const month = Number(dateKey.slice(5, 7)) // 1–12
  // Day 0 of the next month is the last day of the current month (UTC-safe).
  const lastDay = new Date(Date.UTC(year, month, 0))
  return lastDay.toISOString().slice(0, 10)
}

/**
 * The full window (start through end) containing `anchorDate`, for the given
 * cadence. Callers evaluating a window still in progress must clip `windowEnd`
 * to their own reference date themselves — this function returns the window's
 * natural calendar boundaries only.
 */
export function resolveExpectationWindowRange(
  frequency: ExpectationWindowFrequency,
  anchorDate: string
): ExpectationWindowRange {
  if (frequency === 'daily') {
    return { windowKey: anchorDate, windowStart: anchorDate, windowEnd: anchorDate }
  }

  if (frequency === 'weekly') {
    const { weekStart } = getCalendarWeekRange(anchorDate)
    const weekEnd = shiftDateKey(weekStart, 6)
    return { windowKey: weekStart, windowStart: weekStart, windowEnd: weekEnd }
  }

  const windowStart = startOfMonthKey(anchorDate)
  const windowEnd = endOfMonthKey(anchorDate)
  return { windowKey: windowStart.slice(0, 7), windowStart, windowEnd }
}

/**
 * A date guaranteed to fall inside the window immediately before the one
 * starting at `windowStart` — one calendar day earlier always lands in the
 * prior window for every supported cadence, so this needs no per-frequency
 * branching.
 */
export function anchorInPriorWindow(windowStart: string): string {
  return shiftDateKey(windowStart, -1)
}

/**
 * A date guaranteed to fall inside the window immediately after the one
 * ending at `windowEnd`.
 */
export function anchorInNextWindow(windowEnd: string): string {
  return shiftDateKey(windowEnd, 1)
}
