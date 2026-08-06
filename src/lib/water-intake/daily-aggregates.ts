import { computeConsistencyStreak, getCalendarWeekRange } from '@/lib/consistency'

import type { WaterIntakeEntry } from './types'

export function buildDailyWaterTotals(entries: WaterIntakeEntry[]): Record<string, number> {
  const totals: Record<string, number> = {}

  for (const entry of entries) {
    totals[entry.date] = (totals[entry.date] ?? 0) + entry.amountOz
  }

  return totals
}

export function getDailyTotal(
  dailyTotals: Record<string, number>,
  date: string
): number {
  return dailyTotals[date] ?? 0
}

export function computeGoalCompletionPercent(intakeOz: number, goalOz: number): number {
  if (goalOz <= 0) {
    return 0
  }

  return Math.round((intakeOz / goalOz) * 100)
}

function addDays(dateKey: string, delta: number): string {
  const date = new Date(`${dateKey}T12:00:00Z`)
  date.setUTCDate(date.getUTCDate() + delta)
  return date.toISOString().split('T')[0]
}

/**
 * GOAL streak — consecutive days whose total intake met or exceeded the goal.
 *
 * @deprecated Prefer `resolveWaterGoalStreak(resolveWaterConsistency(...))`
 * from `consistency-signals.ts` — Water analytics consumers must read the
 * Consistency Engine's `goal_met` streak variant rather than re-deriving.
 * Kept for integration regression tests that assert engine ↔ helper parity.
 */
export function computeDailyStreak(
  dailyTotals: Record<string, number>,
  goalOz: number,
  referenceDate: string
): number {
  const goalDates = Object.keys(dailyTotals).filter(
    (date) => dailyTotals[date] >= goalOz
  )
  return computeConsistencyStreak(goalDates, { referenceDate })
}

/**
 * LOGGING streak — consecutive days with any recorded intake (> 0).
 *
 * @deprecated Prefer `resolveWaterConsistency(...).currentStreak` (Active
 * Streak). Kept for integration regression tests that assert engine ↔ helper
 * parity.
 */
export function computeLoggingStreak(
  dailyTotals: Record<string, number>,
  referenceDate: string
): number {
  const loggedDates = Object.keys(dailyTotals).filter((date) => dailyTotals[date] > 0)
  return computeConsistencyStreak(loggedDates, { referenceDate })
}

export function listRecentDates(referenceDate: string, dayCount: number): string[] {
  const dates: string[] = []
  for (let index = 0; index < dayCount; index += 1) {
    dates.push(addDays(referenceDate, -index))
  }
  return dates
}

export function computeWeeklyGoalHitRate(
  dailyTotals: Record<string, number>,
  goalOz: number,
  referenceDate: string,
  windowDays = 7
): number {
  if (windowDays === 7) {
    const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
    let daysInWeek = 0
    let hits = 0
    for (const date of listRecentDates(referenceDate, 7)) {
      if (date >= weekStart && date <= weekEnd) {
        daysInWeek += 1
        if (getDailyTotal(dailyTotals, date) >= goalOz) {
          hits += 1
        }
      }
    }
    return Math.round((hits / Math.max(1, daysInWeek)) * 100)
  }

  const dates = listRecentDates(referenceDate, windowDays)
  const hits = dates.filter((date) => getDailyTotal(dailyTotals, date) >= goalOz).length
  return Math.round((hits / windowDays) * 100)
}

export function computeAverageDailyIntake(
  dailyTotals: Record<string, number>,
  referenceDate: string,
  windowDays = 7
): number {
  if (windowDays === 7) {
    const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
    let daysInWeek = 0
    let total = 0
    for (const date of listRecentDates(referenceDate, 7)) {
      if (date >= weekStart && date <= weekEnd) {
        daysInWeek += 1
        total += getDailyTotal(dailyTotals, date)
      }
    }
    return Math.round(total / Math.max(1, daysInWeek))
  }

  const dates = listRecentDates(referenceDate, windowDays)
  const total = dates.reduce((sum, date) => sum + getDailyTotal(dailyTotals, date), 0)
  return Math.round(total / windowDays)
}
