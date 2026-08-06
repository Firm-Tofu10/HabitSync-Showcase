import { shiftDateKey } from '@/lib/consistency'

import { getCalendarTodayDateKey } from './default-performed-date'
import { resolveCalendarReferenceDate } from './calendar-reference-date'
import type { UserTimeSettings } from './user-time-settings'

/** Maximum days in the past a user may backdate a manual log. */
export const BACKDATE_WINDOW_DAYS = 14

export type LogTimestampRow = {
  date: string | null
  session_timestamp: string | null
  created_at?: string | null
}

/**
 * ISO timestamp for the start of a calendar day (noon UTC) from a date key.
 * Avoids timezone edge cases when only a date is selected.
 */
export function performedAtFromDateKey(dateKey: string): string {
  return `${dateKey}T12:00:00.000Z`
}

/** YYYY-MM-DD portion of an ISO performed-at timestamp. */
export function performedDateKeyFromIso(performedAt: string): string {
  return performedAt.slice(0, 10)
}

/**
 * Resolve when the activity happened.
 *
 * - Imports: `session_timestamp` is the session instant; `date` is the session day.
 * - Manual logs: `session_timestamp` stores performed-at; `date` mirrors its day.
 */
export function resolvePerformedAt(row: LogTimestampRow): string | null {
  if (row.date) {
    if (row.session_timestamp) {
      const timestampDay = performedDateKeyFromIso(row.session_timestamp)
      if (timestampDay === row.date) {
        return row.session_timestamp
      }
    }
    return performedAtFromDateKey(row.date)
  }
  if (row.session_timestamp) {
    return row.session_timestamp
  }
  return null
}

/**
 * Performed calendar day — the single date key used by all analytics.
 *
 * Prefer the persisted `date` column (authoritative performed day). Legacy manual
 * logs may have a `session_timestamp` from log time that disagrees with `date`.
 */
export function resolvePerformedDateKey(row: LogTimestampRow): string | null {
  if (row.date) {
    return row.date
  }
  const performedAt = resolvePerformedAt(row)
  if (performedAt) {
    return performedDateKeyFromIso(performedAt)
  }
  return null
}

/** When the user (or import pipeline) created the log row. Audit/history only. */
export function resolveLoggedAt(row: LogTimestampRow): string | null {
  return row.created_at ?? null
}

/**
 * Calendar today for validation and backdate bounds.
 *
 * When `referenceDate` is provided (tests / explicit anchor), it is returned as-is.
 * When `timeSettings` is provided, uses the user's saved timezone.
 * Otherwise falls back to UTC (legacy analytics paths).
 */
export function todayDateKey(
  referenceDate?: string,
  timeSettings?: UserTimeSettings
): string {
  return resolveCalendarReferenceDate(referenceDate, timeSettings)
}

export type BackdateBounds = {
  min: string
  max: string
}

/** Inclusive min/max date keys for the native date picker (today back 14 days). */
export function backdateBounds(
  referenceDate?: string,
  timeSettings?: UserTimeSettings
): BackdateBounds {
  const max = todayDateKey(referenceDate, timeSettings)
  return {
    min: shiftDateKey(max, -(BACKDATE_WINDOW_DAYS - 1)),
    max,
  }
}

export class PerformedDateValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PerformedDateValidationError'
  }
}

/**
 * Validate a user-selected performed date and return normalized performed-at ISO.
 * Rejects future dates and dates older than {@link BACKDATE_WINDOW_DAYS}.
 *
 * `referenceDate` / explicit anchor must be **calendar today** in the user's home
 * timezone — never the late-night default performed date.
 */
export function validatePerformedDateKey(
  performedDateKey: string,
  referenceDate?: string,
  timeSettings?: UserTimeSettings
): { performedAt: string; performedDateKey: string } {
  const { min, max } = backdateBounds(referenceDate, timeSettings)

  if (!/^\d{4}-\d{2}-\d{2}$/.test(performedDateKey)) {
    throw new PerformedDateValidationError('Invalid date format.')
  }
  if (performedDateKey > max) {
    throw new PerformedDateValidationError('Future dates are not allowed.')
  }
  if (performedDateKey < min) {
    throw new PerformedDateValidationError(
      `Dates older than ${BACKDATE_WINDOW_DAYS} days are not allowed.`
    )
  }

  return {
    performedDateKey,
    performedAt: performedAtFromDateKey(performedDateKey),
  }
}
