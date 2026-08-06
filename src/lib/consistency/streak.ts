/**
 * Shared consistency / streak engine.
 *
 * Every archetype (aim training, learning, water intake) computes streaks from
 * this single utility so behavior stays identical everywhere. Archetype-specific
 * notions of an "active day" (minutes studied, goal met, day logged) are applied
 * by the caller BEFORE dates are passed in — this module only counts consecutive
 * calendar days.
 *
 * Date math is done in UTC to avoid timezone / DST drift across month and year
 * boundaries.
 */
import { daysBetween } from '@/lib/human-performance/training-dates'

/** Shift an ISO date key (YYYY-MM-DD) by whole days in UTC. */
export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + deltaDays)
  return date.toISOString().slice(0, 10)
}

/** Default ADR-002 fallback bound — see `maxFallbackGapDays` below. */
export const DEFAULT_MAX_FALLBACK_GAP_DAYS = 1

export interface ConsistencyStreakOptions {
  /** The "today" anchor for the streak (YYYY-MM-DD). */
  referenceDate: string
  /**
   * When true, the streak is 0 unless the reference date itself is active.
   * Default false: if today is not yet active, the streak continues from the
   * most recent active day on/before the reference date instead of collapsing
   * to zero (fixes the "unlogged today wipes the streak" bug).
   */
  requireToday?: boolean
  /**
   * Bounds the today-inactive fallback (ADR-002): the fallback only applies when
   * the most recent active day is within this many days of `referenceDate`.
   * Default 1 — covers exactly the "haven't logged yet today" case the fallback
   * was designed for, without resurrecting streaks across arbitrarily old gaps
   * (Consistency Contract C4 / ADR-028). Pass `Infinity` to restore the
   * pre-freeze unbounded behavior.
   *
   * Vacation days (see `vacationDateKeys`) do not count toward this gap — they
   * pause progression without consuming the fallback budget (Contract C9).
   */
  maxFallbackGapDays?: number
  /**
   * System-generated vacation/capacity-pause days (Contract C9). Transparent to
   * Active Streak: skipped when walking the calendar (do not count toward the
   * streak, do not break it). Real activity on a vacation-labeled day still
   * counts — evidence always wins. Optional; omitted = no pause days.
   */
  vacationDateKeys?: Iterable<string>
}

function buildVacationSet(
  vacationDateKeys: Iterable<string> | undefined,
  referenceDate: string
): Set<string> {
  const vacationSet = new Set<string>()
  if (!vacationDateKeys) {
    return vacationSet
  }
  for (const date of vacationDateKeys) {
    if (date && date <= referenceDate) {
      vacationSet.add(date)
    }
  }
  return vacationSet
}

/**
 * Collect active days walking backward from `start`, treating vacation days as
 * transparent pauses (neither included nor breaking the run). Newest-first order.
 */
function collectBackFrom(
  dateSet: Set<string>,
  vacationSet: Set<string>,
  start: string
): string[] {
  const collected: string[] = []
  let cursor = start
  while (true) {
    if (dateSet.has(cursor)) {
      collected.push(cursor)
      cursor = shiftDateKey(cursor, -1)
      continue
    }
    if (vacationSet.has(cursor)) {
      cursor = shiftDateKey(cursor, -1)
      continue
    }
    break
  }
  return collected
}

/**
 * Calendar days strictly after `from` through `to` (inclusive of `to`) that are
 * not vacation — the effective gap for ADR-002 fallback when pauses intervene.
 */
function effectiveGapDays(
  from: string,
  to: string,
  vacationSet: Set<string>
): number {
  if (from >= to) {
    return 0
  }
  let gap = 0
  let cursor = shiftDateKey(from, 1)
  while (cursor <= to) {
    if (!vacationSet.has(cursor)) {
      gap += 1
    }
    cursor = shiftDateKey(cursor, 1)
  }
  return gap
}

/**
 * True when every calendar day strictly between `earlier` and `later` is a
 * vacation day (or the dates are adjacent). Used by longest-streak bridging.
 */
function gapIsVacationTransparent(
  earlier: string,
  later: string,
  vacationSet: Set<string>
): boolean {
  let cursor = shiftDateKey(earlier, 1)
  while (cursor < later) {
    if (!vacationSet.has(cursor)) {
      return false
    }
    cursor = shiftDateKey(cursor, 1)
  }
  return true
}

/**
 * Active dates that constitute the current Active Streak (newest-first).
 * Same rules as {@link computeConsistencyStreak}; used by presentation to
 * attribute shared-streak contribution without altering streak ownership.
 */
export function collectConsistencyStreakDateKeys(
  activeDates: Iterable<string>,
  options: ConsistencyStreakOptions
): string[] {
  const {
    referenceDate,
    requireToday = false,
    maxFallbackGapDays = DEFAULT_MAX_FALLBACK_GAP_DAYS,
    vacationDateKeys,
  } = options

  const dateSet = new Set<string>()
  for (const date of activeDates) {
    if (date && date <= referenceDate) {
      dateSet.add(date)
    }
  }
  if (dateSet.size === 0) {
    return []
  }

  const vacationSet = buildVacationSet(vacationDateKeys, referenceDate)

  // Mid-vacation reference: walk through leading pause days before anchoring.
  let anchor = referenceDate
  let skippedLeadingVacation = false
  while (vacationSet.has(anchor) && !dateSet.has(anchor)) {
    skippedLeadingVacation = true
    anchor = shiftDateKey(anchor, -1)
  }

  if (dateSet.has(anchor)) {
    // requireToday: only honor a streak that includes the original reference day.
    if (requireToday && !dateSet.has(referenceDate)) {
      return []
    }
    return collectBackFrom(dateSet, vacationSet, anchor)
  }

  if (requireToday) {
    return []
  }

  // Landed on a non-vacation miss after skipping pause days — that miss broke
  // the streak; do not resurrect it via the today-inactive fallback.
  if (skippedLeadingVacation) {
    return []
  }

  // Today is inactive — continue from the most recent active day instead of 0,
  // but only if the effective (non-vacation) gap is within the fallback bound.
  const mostRecent = [...dateSet].sort((a, b) => a.localeCompare(b)).at(-1)!
  const gap =
    vacationSet.size > 0
      ? effectiveGapDays(mostRecent, referenceDate, vacationSet)
      : daysBetween(mostRecent, referenceDate)
  if (gap > maxFallbackGapDays) {
    return []
  }
  return collectBackFrom(dateSet, vacationSet, mostRecent)
}

/**
 * Current consecutive-day streak from a set of already-filtered active dates.
 *
 * Behavior (requireToday=false, the default): anchor at `referenceDate`; if that
 * day is inactive, fall back to counting backward from the most recent active
 * day on/before `referenceDate` — but only when that day is within
 * `maxFallbackGapDays` of `referenceDate` (default 1). Beyond that bound the gap
 * is a real miss, not a "haven't logged yet today" pause, and the streak is 0.
 *
 * Vacation days (Contract C9) are transparent: they pause progression without
 * breaking the streak and do not consume the ADR-002 fallback budget.
 */
export function computeConsistencyStreak(
  activeDates: Iterable<string>,
  options: ConsistencyStreakOptions
): number {
  return collectConsistencyStreakDateKeys(activeDates, options).length
}

export type LongestStreakOptions = {
  /** Vacation days that bridge gaps without inflating the counted run (C9). */
  vacationDateKeys?: Iterable<string>
}

/**
 * Longest consecutive-day run within a set of active dates (order-independent).
 * Deduplicates and sorts internally. Vacation-only gaps between active days
 * are transparent (Contract C9) — they do not break the run and do not add to
 * the day count.
 */
export function computeLongestStreak(
  activeDates: Iterable<string>,
  options: LongestStreakOptions = {}
): number {
  const sorted = [...new Set([...activeDates].filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  )
  if (sorted.length === 0) {
    return 0
  }

  const vacationSet = buildVacationSet(options.vacationDateKeys, sorted[sorted.length - 1]!)

  let longest = 1
  let current = 1
  for (let index = 1; index < sorted.length; index += 1) {
    const prev = sorted[index - 1]!
    const next = sorted[index]!
    if (next === shiftDateKey(prev, 1) || gapIsVacationTransparent(prev, next, vacationSet)) {
      current += 1
      longest = Math.max(longest, current)
    } else {
      current = 1
    }
  }
  return longest
}
