import { startOfWeek } from '@/lib/human-performance/training-dates'

export type CalendarWeekRange = {
  /** Monday (or locale week start) of the calendar week containing referenceDate. */
  weekStart: string
  /** The reference date — end of the partial week window (inclusive). */
  weekEnd: string
}

/**
 * Calendar week containing `referenceDate`, from week start through referenceDate.
 *
 * Used for weekly totals so a new calendar week resets counts instead of a
 * rolling 7-day window bleeding into the previous week.
 */
export function getCalendarWeekRange(referenceDate: string): CalendarWeekRange {
  return {
    weekStart: startOfWeek(referenceDate),
    weekEnd: referenceDate,
  }
}

export function isDateInCalendarWeek(dateKey: string, referenceDate: string): boolean {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  return dateKey >= weekStart && dateKey <= weekEnd
}

export function filterDatesInCalendarWeek(
  dateKeys: Iterable<string>,
  referenceDate: string
): string[] {
  const { weekStart, weekEnd } = getCalendarWeekRange(referenceDate)
  return [...dateKeys].filter((date) => date >= weekStart && date <= weekEnd)
}
