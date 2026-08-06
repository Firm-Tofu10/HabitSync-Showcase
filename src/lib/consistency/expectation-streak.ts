/**
 * Canonical (window-based) streak — Consistency Contract C2, C4, C5, C6, C8, C9.
 *
 * Distinct from `streak.ts`'s day-based "Active Streak": this streak counts
 * *consecutive expectation windows in which the configured commitment was
 * successfully fulfilled*, not consecutive active calendar days. A window is
 * satisfied the moment evidence within it reaches the target (Model A,
 * evaluated implicitly — a window's progress count already only reflects
 * evidence up to the clipped evaluation end, so "immediate" and "final"
 * satisfaction are the same check). Overachievement cannot inflate the count:
 * satisfaction is boolean, never proportional to progress magnitude.
 *
 * Vacation windows (marked via `vacationDateKeys`, never fabricated evidence)
 * are *transparent*: they neither break nor increment the streak, preserving
 * continuity across a pause without pretending a paused window was completed.
 * Real evidence within a vacation-marked window still counts as satisfied —
 * vacation never overrides genuine activity.
 */
import { shiftDateKey } from './streak'
import {
  anchorInNextWindow,
  resolveExpectationWindowRange,
  type ExpectationWindowFrequency,
} from './expectation-window'
import { isExpectationWindowSatisfied } from '@/lib/habits/habit-expectation-progress'

export type { ExpectationWindowFrequency }

export type ExpectationStreakOptions = {
  referenceDate: string
  frequency: ExpectationWindowFrequency
  targetCount: number
  /**
   * System-generated vacation/capacity-pause days associated with the
   * expectation timeline — distinct from user evidence (Contract C9). A
   * window overlapping any of these days is excluded from the streak count
   * rather than treated as a failure, unless real evidence already satisfies
   * it (evidence always wins over a vacation label).
   */
  vacationDateKeys?: string[]
  /** Safety bound on how many windows to scan; guards against malformed input. */
  maxWindowLookback?: number
}

export type ExpectationWindowStatus = 'satisfied' | 'vacation' | 'unsatisfied'

export type ExpectationWindowEvaluation = {
  windowKey: string
  windowStart: string
  /** Evaluation end (clipped to referenceDate when the natural window is still open). */
  windowEnd: string
  /**
   * True when the natural cadence window has not yet closed as of referenceDate.
   * An unsatisfied open window is In Progress — it must not break the streak.
   */
  isOpen: boolean
  progressCount: number
  targetCount: number
  status: ExpectationWindowStatus
}

export type ExpectationStreakResult = {
  frequency: ExpectationWindowFrequency
  targetCount: number
  currentStreak: number
  longestStreak: number
  currentWindowSatisfied: boolean
  currentWindowProgressCount: number
  vacationWindowsExcluded: number
  /** Chronological (oldest → newest) window evaluations for explainability. */
  windows: ExpectationWindowEvaluation[]
}

const DEFAULT_MAX_WINDOW_LOOKBACK = 2000

function countInRange(sortedDates: string[], start: string, end: string): number {
  return sortedDates.filter((date) => date >= start && date <= end).length
}

function overlapsAnyDate(dateSet: Set<string>, start: string, end: string): boolean {
  if (dateSet.size === 0) {
    return false
  }
  let cursor = start
  while (cursor <= end) {
    if (dateSet.has(cursor)) {
      return true
    }
    cursor = shiftDateKey(cursor, 1)
  }
  return false
}

function resolveWindowStatus(
  progressCount: number,
  targetCount: number,
  isVacation: boolean
): ExpectationWindowStatus {
  // Real evidence always wins — a habit performed during a vacation window is
  // still a success; vacation only excuses genuine absence, it never hides
  // genuine presence.
  if (isExpectationWindowSatisfied(progressCount, targetCount)) {
    return 'satisfied'
  }
  return isVacation ? 'vacation' : 'unsatisfied'
}

/**
 * Chronological (oldest → newest) per-window evaluation from `earliestAnchor`
 * through the window containing `referenceDate`. Progress per window is
 * supplied by the caller so Active-day evidence and session-count evidence can
 * share one Consistency-owned window walk (Contract C2/C4).
 */
export function evaluateExpectationWindowsFromProgress(input: {
  options: ExpectationStreakOptions
  earliestAnchor: string
  getProgressCount: (windowStart: string, evalEnd: string) => number
}): ExpectationWindowEvaluation[] {
  const {
    referenceDate,
    frequency,
    targetCount,
    vacationDateKeys = [],
    maxWindowLookback = DEFAULT_MAX_WINDOW_LOOKBACK,
  } = input.options

  if (!input.earliestAnchor || input.earliestAnchor > referenceDate) {
    return []
  }

  const vacationSet = new Set(vacationDateKeys.filter((date) => date && date <= referenceDate))
  const windows: ExpectationWindowEvaluation[] = []
  let anchor = input.earliestAnchor
  let iterations = 0

  while (iterations < maxWindowLookback) {
    const range = resolveExpectationWindowRange(frequency, anchor)
    const evalEnd = range.windowEnd > referenceDate ? referenceDate : range.windowEnd

    const progressCount = input.getProgressCount(range.windowStart, evalEnd)
    const isVacation = overlapsAnyDate(vacationSet, range.windowStart, evalEnd)
    const status = resolveWindowStatus(progressCount, targetCount, isVacation)
    // A window that contains `referenceDate` is still In Progress — including the
    // daily case where windowEnd === referenceDate. Using `>` incorrectly treated
    // "today" as already Missed and zeroed daily opportunity streaks before the
    // day was logged (ADR-002 today-inactive parity for opportunity streaks).
    const isOpen = range.windowEnd >= referenceDate

    windows.push({
      windowKey: range.windowKey,
      windowStart: range.windowStart,
      windowEnd: evalEnd,
      isOpen,
      progressCount,
      targetCount,
      status,
    })

    if (range.windowEnd >= referenceDate) {
      break
    }

    anchor = anchorInNextWindow(range.windowEnd)
    iterations += 1
  }

  return windows
}

/**
 * Chronological (oldest → newest) per-window evaluation from the earliest
 * evidence/vacation date through the window containing `referenceDate`.
 * Progress = unique active dates in each window.
 */
export function evaluateExpectationWindows(
  activeDateKeys: string[],
  options: ExpectationStreakOptions
): ExpectationWindowEvaluation[] {
  const {
    referenceDate,
    vacationDateKeys = [],
  } = options

  const sortedActive = [
    ...new Set(activeDateKeys.filter((date) => date && date <= referenceDate)),
  ].sort((a, b) => a.localeCompare(b))
  const vacationSet = new Set(vacationDateKeys.filter((date) => date && date <= referenceDate))

  const earliestCandidates = [
    ...(sortedActive.length > 0 ? [sortedActive[0]!] : []),
    ...(vacationSet.size > 0 ? [[...vacationSet].sort((a, b) => a.localeCompare(b))[0]!] : []),
  ]
  if (earliestCandidates.length === 0) {
    return []
  }
  const earliestAnchor = earliestCandidates.sort((a, b) => a.localeCompare(b))[0]!

  return evaluateExpectationWindowsFromProgress({
    options,
    earliestAnchor,
    getProgressCount: (windowStart, evalEnd) => countInRange(sortedActive, windowStart, evalEnd),
  })
}

/**
 * Satisfied windows that constitute the current canonical streak (newest-first).
 * Same walk as {@link evaluateExpectationStreak}'s current streak — exported so
 * presentation can attribute contribution without re-implementing streak math.
 *
 * Open (still-in-progress) unsatisfied windows are transparent — like vacation —
 * so a weekly habit that satisfied last week does not show streak 0 mid-week
 * while the current opportunity remains open.
 */
export function collectCanonicalStreakWindows(
  windows: readonly ExpectationWindowEvaluation[]
): ExpectationWindowEvaluation[] {
  const collected: ExpectationWindowEvaluation[] = []
  for (let index = windows.length - 1; index >= 0; index -= 1) {
    const window = windows[index]!
    if (window.status === 'satisfied') {
      collected.push(window)
      continue
    }
    if (window.status === 'vacation') {
      continue
    }
    // In Progress: current opportunity still open — do not break the streak.
    if (window.status === 'unsatisfied' && window.isOpen) {
      continue
    }
    break
  }
  return collected
}

/**
 * Canonical streak from chronological window evaluations (Contract C4).
 *
 * Current streak: walk backward from the most recent window, counting
 * `satisfied` windows and passing transparently through `vacation` windows and
 * open In Progress windows; stop at the first closed `unsatisfied` (Missed).
 *
 * Longest streak: forward scan tracking the best run, where `vacation`
 * windows carry the running count forward without incrementing it.
 */
function computeCanonicalCurrentStreak(windows: ExpectationWindowEvaluation[]): number {
  return collectCanonicalStreakWindows(windows).length
}

function computeCanonicalLongestStreak(windows: ExpectationWindowEvaluation[]): number {
  let longest = 0
  let running = 0
  for (const window of windows) {
    if (window.status === 'satisfied') {
      running += 1
      longest = Math.max(longest, running)
      continue
    }
    if (window.status === 'vacation') {
      continue
    }
    running = 0
  }
  return longest
}

export function evaluateExpectationStreak(
  activeDateKeys: string[],
  options: ExpectationStreakOptions
): ExpectationStreakResult {
  const windows = evaluateExpectationWindows(activeDateKeys, options)
  const currentWindow = windows.at(-1) ?? null
  const vacationWindowsExcluded = windows.filter((window) => window.status === 'vacation').length

  return {
    frequency: options.frequency,
    targetCount: options.targetCount,
    currentStreak: computeCanonicalCurrentStreak(windows),
    longestStreak: computeCanonicalLongestStreak(windows),
    currentWindowSatisfied: currentWindow?.status === 'satisfied',
    currentWindowProgressCount: currentWindow?.progressCount ?? 0,
    vacationWindowsExcluded,
    windows,
  }
}
