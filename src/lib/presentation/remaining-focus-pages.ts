import { REMAINING_FOCUS_PREVIEW_LIMIT } from '@/lib/presentation/remaining-focus-preview'
import type { FocusRecommendation } from '@/lib/focus'

/**
 * Presentation-only Remaining Focus paging.
 * Preserves Focus Engine order (remaining + overflow). Does not re-rank.
 */

export function buildRemainingFocusQueue(
  remaining: readonly FocusRecommendation[],
  remainingOverflow: readonly FocusRecommendation[] = []
): FocusRecommendation[] {
  return [...remaining, ...remainingOverflow]
}

export function countRemainingFocusPages(
  totalCount: number,
  pageSize = REMAINING_FOCUS_PREVIEW_LIMIT
): number {
  if (totalCount <= 0) {
    return 0
  }
  return Math.ceil(totalCount / pageSize)
}

/** Never allow a page index that would render an empty Remaining Focus page. */
export function clampRemainingFocusPageIndex(
  pageIndex: number,
  totalCount: number,
  pageSize = REMAINING_FOCUS_PREVIEW_LIMIT
): number {
  if (totalCount <= 0) {
    return 0
  }
  const maxPage = countRemainingFocusPages(totalCount, pageSize) - 1
  return Math.min(Math.max(0, pageIndex), maxPage)
}

export function sliceRemainingFocusPage(input: {
  queue: readonly FocusRecommendation[]
  pageIndex: number
  pageSize?: number
}): FocusRecommendation[] {
  const pageSize = input.pageSize ?? REMAINING_FOCUS_PREVIEW_LIMIT
  const safePage = clampRemainingFocusPageIndex(input.pageIndex, input.queue.length, pageSize)
  const start = safePage * pageSize
  return input.queue.slice(start, start + pageSize)
}

export function formatRemainingFocusPageLabel(input: {
  pageIndex: number
  totalCount: number
  pageSize?: number
}): string | null {
  const pageSize = input.pageSize ?? REMAINING_FOCUS_PREVIEW_LIMIT
  if (input.totalCount <= 0) {
    return null
  }

  const pageIndex = clampRemainingFocusPageIndex(input.pageIndex, input.totalCount, pageSize)
  const start = pageIndex * pageSize + 1
  const end = Math.min(input.totalCount, (pageIndex + 1) * pageSize)

  if (start === 1 && end === input.totalCount) {
    return null
  }

  return `${start}–${end} of ${input.totalCount}`
}

/**
 * After a log/reload, keep the user progressing through today's queue.
 * If the logged habit left Remaining Focus, land on the page that holds the next item.
 * Always returns a page that is non-empty when nextIds is non-empty.
 */
export function resolveRemainingFocusPageAfterChange(input: {
  previousIds: readonly string[]
  nextIds: readonly string[]
  previousPageIndex: number
  pageSize?: number
  loggedHabitId?: string | null
}): number {
  const pageSize = input.pageSize ?? REMAINING_FOCUS_PREVIEW_LIMIT

  if (input.nextIds.length === 0) {
    return 0
  }

  const maxPage = countRemainingFocusPages(input.nextIds.length, pageSize) - 1
  const loggedHabitId = input.loggedHabitId ?? null

  let resolved = clampRemainingFocusPageIndex(input.previousPageIndex, input.nextIds.length, pageSize)

  if (loggedHabitId && !input.nextIds.includes(loggedHabitId)) {
    const previousIndex = input.previousIds.indexOf(loggedHabitId)
    if (previousIndex >= 0) {
      if (previousIndex < input.nextIds.length) {
        resolved = Math.floor(previousIndex / pageSize)
      } else {
        resolved = maxPage
      }
    }
  } else if (loggedHabitId && input.nextIds.includes(loggedHabitId)) {
    const index = input.nextIds.indexOf(loggedHabitId)
    resolved = Math.floor(index / pageSize)
  }

  return clampRemainingFocusPageIndex(resolved, input.nextIds.length, pageSize)
}

/** Presentation snapshot for controls + visible cards — keeps paging UI consistent. */
export function presentRemainingFocusPage(input: {
  queue: readonly FocusRecommendation[]
  pageIndex: number
  pageSize?: number
}): {
  pageIndex: number
  pageCount: number
  pageLabel: string | null
  visible: FocusRecommendation[]
  canGoPrevious: boolean
  canGoNext: boolean
} {
  const pageSize = input.pageSize ?? REMAINING_FOCUS_PREVIEW_LIMIT
  const totalCount = input.queue.length
  const pageCount = countRemainingFocusPages(totalCount, pageSize)
  const pageIndex = clampRemainingFocusPageIndex(input.pageIndex, totalCount, pageSize)
  const visible = sliceRemainingFocusPage({
    queue: input.queue,
    pageIndex,
    pageSize,
  })

  return {
    pageIndex,
    pageCount,
    pageLabel: formatRemainingFocusPageLabel({ pageIndex, totalCount, pageSize }),
    visible,
    canGoPrevious: pageIndex > 0,
    canGoNext: pageCount > 0 && pageIndex < pageCount - 1,
  }
}
