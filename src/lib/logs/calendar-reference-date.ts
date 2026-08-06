import { getCalendarTodayDateKey } from './default-performed-date'
import type { UserTimeSettings } from './user-time-settings'

/**
 * Resolve the analytics "today" anchor (calendar today in the user's home timezone).
 *
 * - Explicit `referenceDate` wins (tests, callers that already resolved calendar today).
 * - Otherwise uses {@link getCalendarTodayDateKey} when time settings are available.
 * - Falls back to UTC calendar day only when no settings exist (legacy server/tests).
 */
export function resolveCalendarReferenceDate(
  referenceDate?: string,
  timeSettings?: UserTimeSettings,
  now: Date = new Date()
): string {
  if (referenceDate) {
    return referenceDate
  }
  if (timeSettings) {
    return getCalendarTodayDateKey(timeSettings, now)
  }
  return now.toISOString().slice(0, 10)
}
