import { TODAYS_FOCUS_MAX } from '@/lib/focus/focus-recommendation'

/**
 * Presentation copy for Remaining Focus preview vs overflow.
 * Does not affect Focus ranking or progress calculations.
 */
export function formatRemainingFocusPreviewSummary(input: {
  previewCount: number
  totalRemainingCount: number
}): string | null {
  if (input.totalRemainingCount <= input.previewCount) {
    return null
  }

  return `Showing ${input.previewCount} of ${input.totalRemainingCount} remaining habits.`
}

export function formatRemainingFocusExpandLabel(input: {
  expanded: boolean
  totalRemainingCount: number
}): string {
  if (input.expanded) {
    return 'Show top priorities'
  }

  return `View all (${input.totalRemainingCount})`
}

/** Default preview window for Remaining Focus cards — mirrors Focus preview cap. */
export const REMAINING_FOCUS_PREVIEW_LIMIT = TODAYS_FOCUS_MAX
