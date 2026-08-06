import { computeLongestStreak } from '@/lib/consistency'
import { extractTrainingDates } from '@/lib/human-performance/training-dates'
import type { LogDisplayRecord } from '@/lib/analytics/types'

/**
 * Longest run of consecutive calendar days with activity.
 * Delegates to the shared consistency engine so every archetype's longest-streak
 * math is identical.
 */
export function computeLongestConsecutiveDayStreak(dates: string[]): number {
  return computeLongestStreak(dates)
}

export function computeLongestStreakFromLogs(logs: LogDisplayRecord[]): number {
  return computeLongestStreak(extractTrainingDates(logs))
}
