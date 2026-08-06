import { shiftDateKey } from '@/lib/consistency'

import {
  DEFAULT_PREVIOUS_DAY_CUTOFF,
  normalizePreviousDayCutoffTime,
  type UserTimeSettings,
} from './user-time-settings'

type LocalDateTimeParts = {
  dateKey: string
  hour: number
  minute: number
}

function parseCutoffMinutes(cutoffTime: string): number {
  const normalized = normalizePreviousDayCutoffTime(cutoffTime)
  const [hours, minutes] = normalized.split(':').map(Number)
  return hours * 60 + minutes
}

function getLocalDateTimeParts(timezone: string, now: Date): LocalDateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

  const parts = formatter.formatToParts(now)
  const read = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? '00'

  let hour = Number(read('hour'))
  if (hour === 24) {
    hour = 0
  }

  return {
    dateKey: `${read('year')}-${read('month')}-${read('day')}`,
    hour,
    minute: Number(read('minute')),
  }
}

/**
 * Calendar "today" in the user's saved timezone (no late-night cutoff).
 * Used as the max selectable date and validation reference for logging forms.
 */
export function getCalendarTodayDateKey(
  settings: UserTimeSettings,
  now: Date = new Date()
): string {
  return getLocalDateTimeParts(settings.timezone, now).dateKey
}

/**
 * Default performed date for logging forms.
 *
 * If the current local time is before {@link UserTimeSettings.previousDayCutoffTime},
 * returns yesterday's calendar date in the user's timezone; otherwise returns today.
 */
export function getDefaultPerformedDate(
  settings: UserTimeSettings,
  now: Date = new Date()
): string {
  const cutoffTime = settings.previousDayCutoffTime ?? DEFAULT_PREVIOUS_DAY_CUTOFF
  const { dateKey, hour, minute } = getLocalDateTimeParts(settings.timezone, now)
  const localMinutes = hour * 60 + minute
  const cutoffMinutes = parseCutoffMinutes(cutoffTime)

  if (localMinutes < cutoffMinutes) {
    return shiftDateKey(dateKey, -1)
  }

  return dateKey
}
