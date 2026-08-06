'use client'

import { useMemo } from 'react'

import { usePersonalizationOptional } from '@/contexts/PersonalizationContext'
import {
  getCalendarTodayDateKey,
  userTimeSettingsFromProfile,
  type UserTimeSettings,
} from '@/lib/logs'
import { getPresentationHabitDayReference } from '@/lib/presentation/habit-day-reference'
import { detectBrowserTimezone } from '@/lib/user-profile'

function browserFallbackTimezone(): string {
  return typeof window !== 'undefined' ? detectBrowserTimezone() : 'UTC'
}

/**
 * Saved user time settings with browser timezone as runtime fallback when unset.
 * Safe outside PersonalizationProvider — uses browser/UTC defaults until profile loads.
 */
export function useUserTimeSettings(): UserTimeSettings {
  const personalization = usePersonalizationOptional()
  const profile = personalization?.profile

  return useMemo(
    () =>
      userTimeSettingsFromProfile(profile ?? {}, {
        fallbackTimezone: browserFallbackTimezone(),
      }),
    [profile?.timezone, profile?.previousDayCutoffTime]
  )
}

/**
 * Shared presentation reference dates for the user's configured Habit Day.
 *
 * - `presentationReferenceDate` / `habitDayDateKey` — user-facing "today" (late-night cutoff applied)
 * - `calendarTodayDateKey` — calendar today for log validation max only
 */
export function usePresentationReferenceDate() {
  const settings = useUserTimeSettings()
  const habitDayDateKey = useMemo(
    () => getPresentationHabitDayReference(settings),
    [settings]
  )
  const calendarTodayDateKey = useMemo(
    () => getCalendarTodayDateKey(settings),
    [settings]
  )

  return {
    settings,
    habitDayDateKey,
    presentationReferenceDate: habitDayDateKey,
    calendarTodayDateKey,
    /** @deprecated Use {@link presentationReferenceDate} for user-facing surfaces. */
    referenceDate: habitDayDateKey,
  }
}

/**
 * @deprecated Prefer {@link usePresentationReferenceDate} — kept for logging form imports.
 */
export function useCalendarToday() {
  return usePresentationReferenceDate()
}
