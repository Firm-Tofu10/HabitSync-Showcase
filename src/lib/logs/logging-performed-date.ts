import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
} from './default-performed-date'
import {
  backdateBounds,
  validatePerformedDateKey,
} from './timestamps'
import type { UserTimeSettings } from './user-time-settings'

export type LoggingPerformedDateValidationInput = {
  performedDateKey: string
  /** Calendar today in the user's home timezone. */
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
  timeSettings?: UserTimeSettings
}

function resolveCalendarTodayDateKey(input: {
  calendarTodayDateKey?: string
  referenceDate?: string
  timeSettings?: UserTimeSettings
}): string {
  if (input.calendarTodayDateKey) {
    return input.calendarTodayDateKey
  }
  if (input.referenceDate) {
    return input.referenceDate
  }
  if (input.timeSettings) {
    return getCalendarTodayDateKey(input.timeSettings)
  }
  throw new Error('calendarTodayDateKey, referenceDate, or timeSettings is required')
}

/**
 * Validate a logging performed date against calendar today (not the late-night default).
 */
export function validateLoggingPerformedDate(input: LoggingPerformedDateValidationInput) {
  const calendarTodayDateKey = resolveCalendarTodayDateKey(input)
  return validatePerformedDateKey(
    input.performedDateKey,
    calendarTodayDateKey,
    input.timeSettings
  )
}

export { backdateBounds, getCalendarTodayDateKey, getDefaultPerformedDate }
