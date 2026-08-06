import {
  getCalendarTodayDateKey,
  getDefaultPerformedDate,
  type UserTimeSettings,
} from '@/lib/logs'
import { getPresentationHabitDayReference } from '@/lib/presentation/habit-day-reference'

/**
 * Canonical Temporal Context (CTC) — value object produced by the
 * Canonical Temporal Resolution Boundary (CTRB).
 *
 * Alias fields (presentation / evaluation / capacity reference) are required
 * to equal {@link habitDayDateKey}. This module does not redesign Time System
 * formulas; it packages their outputs for product composition.
 */
export type CanonicalTemporalContext = {
  timeSettings: UserTimeSettings
  habitDayDateKey: string
  calendarTodayDateKey: string
  /** Alias of {@link habitDayDateKey}. */
  presentationReferenceDate: string
  /** Alias of {@link habitDayDateKey} — pass to engines as `referenceDate`. */
  evaluationReferenceDate: string
  /** Alias of {@link habitDayDateKey} — CapacityContext.referenceDate. */
  capacityReferenceDate: string
  /** Wall-clock instant used for this resolution pass. */
  resolvedAt: Date
}

export type ResolveCanonicalTemporalContextInput = {
  timeSettings: UserTimeSettings
  now?: Date
}

/**
 * Pure CTC resolution — the only product-layer derivation of Habit Day /
 * Calendar Day from Time Settings (Time System utilities remain the math owners).
 */
export function resolveCanonicalTemporalContext(
  input: ResolveCanonicalTemporalContextInput
): CanonicalTemporalContext {
  const resolvedAt = input.now ?? new Date()
  const { timeSettings } = input

  const habitDayDateKey = getPresentationHabitDayReference(timeSettings, resolvedAt)
  const calendarTodayDateKey = getCalendarTodayDateKey(timeSettings, resolvedAt)

  // Defensive equality with Habit Day formula owner (same implementation).
  if (habitDayDateKey !== getDefaultPerformedDate(timeSettings, resolvedAt)) {
    throw new Error(
      'Canonical Temporal Context invariant violated: Habit Day must equal getDefaultPerformedDate'
    )
  }

  return {
    timeSettings,
    habitDayDateKey,
    calendarTodayDateKey,
    presentationReferenceDate: habitDayDateKey,
    evaluationReferenceDate: habitDayDateKey,
    capacityReferenceDate: habitDayDateKey,
    resolvedAt,
  }
}

/** Architectural invariant: all Habit Day aliases are identical. */
export function assertCanonicalTemporalAliases(
  context: CanonicalTemporalContext
): void {
  const { habitDayDateKey } = context
  if (
    context.presentationReferenceDate !== habitDayDateKey ||
    context.evaluationReferenceDate !== habitDayDateKey ||
    context.capacityReferenceDate !== habitDayDateKey
  ) {
    throw new Error(
      'Canonical Temporal Context invariant violated: Habit Day aliases must be equal'
    )
  }
}
