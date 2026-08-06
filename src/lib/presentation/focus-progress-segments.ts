import type { FocusRecommendation } from '@/lib/focus'
import type { TodaysFocusProgressSummary } from '@/lib/presentation/dashboard-today-completion'
import { hasDashboardLoggedToday } from '@/lib/presentation/dashboard-portfolio-groups'

export type FocusProgressSegmentKind =
  | 'completed'
  | 'completed_via_shared'
  | 'resolved_no'
  | 'remaining'

export type FocusProgressSegments = {
  /** Successful Habit Day completions with local activity today — Progress numerator share. */
  completed: number
  /**
   * Shared-expectation obligations met without local Habit Day activity on the
   * representative (alternative fulfillment). Still counts in Progress numerator.
   */
  completedViaShared: number
  /**
   * Outcome Logging "No" (and any other answered-without-success obligations).
   * Derived: total − completed − completedViaShared − remaining. Not a new Focus evaluation.
   */
  resolvedNo: number
  /** Still requiring action (Remaining Focus + overflow). */
  remaining: number
  total: number
  /** Preserved Progress percentage (successful / actionable). */
  percent: number
}

/**
 * Presentation-only segmentation of Focus Progress.
 *
 * Consumes existing Focus Engine output. Does not recompute obligations.
 *
 * Architecture (dashboard-ux-contracts):
 * - Progress numerator = successful completions only (Yes / shared satisfaction)
 * - Outcome Logging No leaves Remaining and Completed Today
 * - No remains in the Progress denominator as a resolved obligation
 * - Denominator stays stable when an obligation is met via alternative fulfillment
 *
 * Therefore: remaining + completed + completedViaShared + No-resolved = Progress total
 */
export function presentFocusProgressSegments(input: {
  progress: TodaysFocusProgressSummary
  /** remaining.length + remainingOverflow.length from Focus presentation */
  remainingCount: number
  /**
   * Count of Completed Today cards whose obligation is met via alternative fulfillment
   * without local Habit Day activity today. Capped by progress.completed.
   */
  completedViaSharedCount?: number
}): FocusProgressSegments {
  const { completed: completedTotal, total, percent } = input.progress
  const completedViaShared = Math.max(
    0,
    Math.min(input.completedViaSharedCount ?? 0, Math.max(0, completedTotal))
  )
  const completed = Math.max(0, completedTotal - completedViaShared)
  const remaining = Math.max(
    0,
    Math.min(input.remainingCount, Math.max(0, total - completedTotal))
  )
  const resolvedNo = Math.max(0, total - completedTotal - remaining)

  return {
    completed,
    completedViaShared,
    resolvedNo,
    remaining,
    total,
    percent,
  }
}

export function buildFocusProgressSegmentSequence(
  segments: FocusProgressSegments
): FocusProgressSegmentKind[] {
  return [
    ...Array.from({ length: segments.completed }, () => 'completed' as const),
    ...Array.from({ length: segments.completedViaShared }, () => 'completed_via_shared' as const),
    ...Array.from({ length: segments.resolvedNo }, () => 'resolved_no' as const),
    ...Array.from({ length: segments.remaining }, () => 'remaining' as const),
  ]
}

export function formatFocusProgressSegmentsLabel(segments: FocusProgressSegments): string {
  const parts: string[] = []
  if (segments.completed > 0) {
    parts.push(`${segments.completed} completed`)
  }
  if (segments.completedViaShared > 0) {
    parts.push(`${segments.completedViaShared} via shared activity`)
  }
  if (segments.completed === 0 && segments.completedViaShared === 0) {
    parts.push('0 completed')
  }
  if (segments.resolvedNo > 0) {
    parts.push(`${segments.resolvedNo} not today`)
  }
  if (segments.remaining > 0) {
    parts.push(`${segments.remaining} remaining`)
  }
  return parts.join(', ')
}

/** Compact on-card summary with separators that cannot collapse into one word. */
export function formatFocusProgressSegmentsSummary(segments: FocusProgressSegments): string {
  const parts: string[] = []
  if (segments.completed > 0 || segments.completedViaShared === 0) {
    parts.push(`${segments.completed} ✓`)
  }
  if (segments.completedViaShared > 0) {
    parts.push(`${segments.completedViaShared} via`)
  }
  if (segments.resolvedNo > 0) {
    parts.push(`${segments.resolvedNo} ✕`)
  }
  parts.push(`${segments.remaining} remaining`)
  return parts.join(' · ')
}

/**
 * Presentation-only: Completed Today cards met via alternative fulfillment without
 * local Habit Day activity on the representative today.
 */
export function countCompletedViaSharedFocusCards(
  completedToday: readonly FocusRecommendation[],
  referenceDate: string
): number {
  return completedToday.filter((item) => {
    const alternativeFulfillment = item.navigable.summary.alternativeFulfillment
    if (!alternativeFulfillment?.satisfied) {
      return false
    }
    return !hasDashboardLoggedToday(item.navigable.summary, referenceDate)
  }).length
}
