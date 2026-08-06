/**
 * Minimal date helpers for visualization aggregation.
 * These only group / bucket existing recorded dates for display — they never
 * derive new analytics metrics.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** Parse a yyyy-mm-dd (or ISO) string to a UTC-midnight Date; null when invalid. */
export function parseISODate(value: string | null | undefined): Date | null {
  if (!value) {
    return null
  }
  const datePart = value.slice(0, 10)
  const parsed = new Date(`${datePart}T00:00:00.000Z`)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

/** Format a Date as yyyy-mm-dd (UTC). */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Add (or subtract) whole days to a Date, returning a new Date. */
export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY)
}

/** Whole-day difference (a - b), floored. */
export function diffInDays(a: Date, b: Date): number {
  return Math.floor((a.getTime() - b.getTime()) / MS_PER_DAY)
}

/** Weekday index with Monday = 0 ... Sunday = 6. */
export function weekdayMonday0(date: Date): number {
  return (date.getUTCDay() + 6) % 7
}

/** Short weekday labels (Monday-first) for heatmap rows. */
export const WEEKDAY_LABELS_MONDAY_FIRST = [
  'Mon',
  'Tue',
  'Wed',
  'Thu',
  'Fri',
  'Sat',
  'Sun',
] as const

/**
 * Count occurrences per calendar day from a list of date-bearing records.
 * Returns a Map keyed by yyyy-mm-dd. Pure aggregation of existing dates.
 */
export function countByDate(dates: Array<string | null | undefined>): Map<string, number> {
  const counts = new Map<string, number>()
  for (const raw of dates) {
    const parsed = parseISODate(raw)
    if (!parsed) {
      continue
    }
    const key = toISODate(parsed)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

/**
 * Sum numeric values per calendar day. Pure aggregation of recorded values —
 * no averaging, smoothing, or derived metrics.
 */
export function sumByDate(
  entries: Array<{ date: string | null | undefined; value: number }>
): Map<string, number> {
  const totals = new Map<string, number>()
  for (const entry of entries) {
    const parsed = parseISODate(entry.date)
    if (!parsed || !Number.isFinite(entry.value)) {
      continue
    }
    const key = toISODate(parsed)
    totals.set(key, (totals.get(key) ?? 0) + entry.value)
  }
  return totals
}
