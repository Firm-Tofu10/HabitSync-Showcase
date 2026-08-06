'use client'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'
import type { UserTimeSettings } from '@/lib/logs'

export type LoggingPerformedDateDefaults = {
  settings: UserTimeSettings
  /** Calendar today in the user's home timezone — max selectable date / validation anchor. */
  calendarTodayDateKey: string
  /** @deprecated Use {@link calendarTodayDateKey}. Kept for call sites migrating gradually. */
  referenceDate: string
  /**
   * Initial performed date for logging forms (Habit Day / late-night cutoff).
   * Equals CTC {@link presentationReferenceDate}.
   */
  defaultPerformedDate: string
  /** Habit Day from Canonical Temporal Context — presentation "today". */
  presentationReferenceDate: string
}

/**
 * Resolves default performed-date values for logging forms from Canonical Temporal Context.
 * Must run under Personalization → CTRB. Does not independently derive Habit Day.
 */
export function useLoggingPerformedDateDefaults(): LoggingPerformedDateDefaults {
  const temporal = useCanonicalTemporalContext()

  return {
    settings: temporal.timeSettings,
    calendarTodayDateKey: temporal.calendarTodayDateKey,
    referenceDate: temporal.calendarTodayDateKey,
    defaultPerformedDate: temporal.presentationReferenceDate,
    presentationReferenceDate: temporal.presentationReferenceDate,
  }
}
