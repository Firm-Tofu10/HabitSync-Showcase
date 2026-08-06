import { performedAtFromDateKey, validateLoggingPerformedDate, type UserTimeSettings } from '@/lib/logs'

import type { CanonicalSession } from './adapters/types'

/**
 * Apply a user-selected performed date to imported sessions.
 * Metrics and dedup keys stay unchanged; only `date` / `session_timestamp` shift.
 */
export function applyPerformedDateToSession(
  session: CanonicalSession,
  performedDateKey: string,
  options?: {
    calendarTodayDateKey?: string
    referenceDate?: string
    timeSettings?: UserTimeSettings
  }
): CanonicalSession {
  const { performedDateKey: normalized, performedAt } = validateLoggingPerformedDate({
    performedDateKey,
    calendarTodayDateKey: options?.calendarTodayDateKey,
    referenceDate: options?.referenceDate,
    timeSettings: options?.timeSettings,
  })

  return {
    ...session,
    sessionDate: normalized,
    sessionTimestamp: new Date(performedAt),
  }
}

export function resolveImportPerformedAt(
  performedDateKey: string,
  options?: {
    calendarTodayDateKey?: string
    referenceDate?: string
    timeSettings?: UserTimeSettings
  }
): { performedDateKey: string; performedAt: string } {
  return validateLoggingPerformedDate({
    performedDateKey,
    calendarTodayDateKey: options?.calendarTodayDateKey,
    referenceDate: options?.referenceDate,
    timeSettings: options?.timeSettings,
  })
}

export { performedAtFromDateKey } from '@/lib/logs'
