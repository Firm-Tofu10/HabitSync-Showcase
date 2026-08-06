import { shiftDateKey } from '@/lib/consistency'

import { getDefaultPerformedDate, getCalendarTodayDateKey } from '@/lib/logs/default-performed-date'
import type { UserTimeSettings } from '@/lib/logs/user-time-settings'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatShortDate(dateKey: string): string {
  const [, month, day] = dateKey.split('-')
  const monthIndex = Number(month) - 1
  return `${MONTHS[monthIndex] ?? month} ${Number(day)}`
}

/**
 * User-facing "today" for presentation surfaces — respects the Habit Day cutoff.
 *
 * Before `previousDayCutoffTime`, the current habit day is yesterday's calendar date.
 * Logging forms still use {@link getCalendarTodayDateKey} as the max selectable date.
 */
export function getPresentationHabitDayReference(
  settings: UserTimeSettings,
  now: Date = new Date()
): string {
  return getDefaultPerformedDate(settings, now)
}

export function resolvePresentationReferenceDate(input: {
  referenceDate?: string
  timeSettings?: UserTimeSettings
  now?: Date
}): string {
  if (input.referenceDate) {
    return input.referenceDate
  }
  if (input.timeSettings) {
    return getPresentationHabitDayReference(input.timeSettings, input.now)
  }
  return (input.now ?? new Date()).toISOString().slice(0, 10)
}

export function formatCurrentHabitDayLabel(
  habitDayDateKey: string,
  calendarTodayDateKey?: string
): string {
  if (calendarTodayDateKey) {
    if (habitDayDateKey === calendarTodayDateKey) {
      return 'Today'
    }
    if (habitDayDateKey === shiftDateKey(calendarTodayDateKey, -1)) {
      return 'Yesterday'
    }
  }

  return formatShortDate(habitDayDateKey)
}

/** Calendar today — validation max and import boundaries only. */
export { getCalendarTodayDateKey }
