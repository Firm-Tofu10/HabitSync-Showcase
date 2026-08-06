/**
 * Presentation-only Completed Today visibility.
 * History expands naturally — no horizontal paging.
 */

/** Prefer a single row when width allows (up to five cards). */
export const COMPLETED_TODAY_SINGLE_ROW_MAX = 5

/** Show all cards without a control through ten; beyond that, collapse. */
export const COMPLETED_TODAY_COLLAPSED_MAX = 10

export function presentCompletedTodayVisibleCount(input: {
  totalCount: number
  expanded: boolean
}): number {
  if (input.totalCount <= COMPLETED_TODAY_COLLAPSED_MAX) {
    return input.totalCount
  }

  return input.expanded ? input.totalCount : COMPLETED_TODAY_COLLAPSED_MAX
}

export function shouldOfferCompletedTodayShowMore(totalCount: number): boolean {
  return totalCount > COMPLETED_TODAY_COLLAPSED_MAX
}

export function formatCompletedTodayExpandLabel(input: {
  expanded: boolean
  totalCount: number
  visibleCount: number
}): string {
  if (input.expanded) {
    return 'Show less'
  }

  const hidden = Math.max(0, input.totalCount - input.visibleCount)
  return hidden > 0 ? `Show more (${hidden})` : 'Show more'
}

/** CSS modifier hint: one-row preference when five or fewer cards. */
export function resolveCompletedTodayGridModifier(visibleCount: number): 'single' | 'multi' {
  return visibleCount <= COMPLETED_TODAY_SINGLE_ROW_MAX ? 'single' : 'multi'
}
