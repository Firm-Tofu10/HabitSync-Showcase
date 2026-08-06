import { getCalendarTodayDateKey } from './default-performed-date'

import type { UserProfile } from '@/lib/user-profile'

/** Default cutoff: midnight — logs before 00:00 default to the previous calendar day. */
export const DEFAULT_PREVIOUS_DAY_CUTOFF = '00:00'

/**
 * User-controlled time preferences for default performed-date selection.
 * Stored on {@link UserProfile} in localStorage.
 */
export type UserTimeSettings = {
  /** IANA timezone, e.g. America/Denver */
  timezone: string
  /** Local HH:mm — activities logged before this time default to yesterday. */
  previousDayCutoffTime: string
}

export function normalizePreviousDayCutoffTime(value: string | undefined): string {
  if (!value?.trim()) {
    return DEFAULT_PREVIOUS_DAY_CUTOFF
  }

  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim())
  if (!match) {
    return DEFAULT_PREVIOUS_DAY_CUTOFF
  }

  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return DEFAULT_PREVIOUS_DAY_CUTOFF
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function userTimeSettingsFromProfile(
  profile: Pick<UserProfile, 'timezone' | 'previousDayCutoffTime'>,
  options?: { fallbackTimezone?: string }
): UserTimeSettings {
  return {
    timezone: profile.timezone ?? options?.fallbackTimezone ?? 'UTC',
    previousDayCutoffTime: normalizePreviousDayCutoffTime(profile.previousDayCutoffTime),
  }
}

/**
 * Pure calendar-today resolution from profile fields — no React dependency.
 * Used by client hooks and safe fallbacks when personalization is unavailable.
 */
export function calendarTodayFromProfile(
  profile?: Pick<UserProfile, 'timezone' | 'previousDayCutoffTime'> | null,
  options?: { fallbackTimezone?: string; now?: Date }
): string {
  const settings = userTimeSettingsFromProfile(profile ?? {}, options)
  return getCalendarTodayDateKey(settings, options?.now)
}
