import { describe, expect, it } from 'vitest'

import type { FocusRecommendation } from '@/lib/focus'
import { REMAINING_FOCUS_PREVIEW_LIMIT } from '@/lib/presentation/remaining-focus-preview'

import {
  buildRemainingFocusQueue,
  clampRemainingFocusPageIndex,
  countRemainingFocusPages,
  formatRemainingFocusPageLabel,
  presentRemainingFocusPage,
  resolveRemainingFocusPageAfterChange,
  sliceRemainingFocusPage,
} from './remaining-focus-pages'

function stubRecommendation(habitId: string): FocusRecommendation {
  return {
    habitId,
    navigable: {
      href: `/habit/${habitId}`,
      summary: { habitId, habitName: habitId } as FocusRecommendation['navigable']['summary'],
    },
    priority: 1,
    reason: 'test',
    recommendation: 'test',
  }
}

function queueOf(count: number): FocusRecommendation[] {
  return Array.from({ length: count }, (_, index) => stubRecommendation(`h${index + 1}`))
}

function simulateFocusSplit(total: number): {
  remaining: FocusRecommendation[]
  remainingOverflow: FocusRecommendation[]
} {
  const queue = queueOf(total)
  return {
    remaining: queue.slice(0, REMAINING_FOCUS_PREVIEW_LIMIT),
    remainingOverflow: queue.slice(REMAINING_FOCUS_PREVIEW_LIMIT),
  }
}

describe('remaining-focus-pages', () => {
  it('preserves Focus order across remaining and overflow', () => {
    const queue = buildRemainingFocusQueue(
      [stubRecommendation('a'), stubRecommendation('b')],
      [stubRecommendation('c'), stubRecommendation('d')]
    )
    expect(queue.map((item) => item.habitId)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('slices pages without reordering', () => {
    const queue = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(stubRecommendation)
    expect(sliceRemainingFocusPage({ queue, pageIndex: 0 }).map((item) => item.habitId)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ])
    expect(sliceRemainingFocusPage({ queue, pageIndex: 1 }).map((item) => item.habitId)).toEqual([
      'f',
      'g',
    ])
    expect(countRemainingFocusPages(7)).toBe(2)
  })

  it('never returns an empty page when the queue is non-empty', () => {
    const queue = queueOf(6)
    expect(sliceRemainingFocusPage({ queue, pageIndex: 99 })).toHaveLength(1)
    expect(clampRemainingFocusPageIndex(99, 6)).toBe(1)
    expect(clampRemainingFocusPageIndex(-3, 6)).toBe(0)
  })

  it('labels partial pages only', () => {
    expect(formatRemainingFocusPageLabel({ pageIndex: 0, totalCount: 4 })).toBeNull()
    expect(formatRemainingFocusPageLabel({ pageIndex: 0, totalCount: 8 })).toBe('1–5 of 8')
    expect(formatRemainingFocusPageLabel({ pageIndex: 1, totalCount: 8 })).toBe('6–8 of 8')
  })

  it('advances to the next habit page when the logged habit leaves Remaining', () => {
    expect(
      resolveRemainingFocusPageAfterChange({
        previousIds: ['a', 'b', 'c', 'd', 'e', 'f'],
        nextIds: ['b', 'c', 'd', 'e', 'f'],
        previousPageIndex: 0,
        loggedHabitId: 'a',
      })
    ).toBe(0)

    expect(
      resolveRemainingFocusPageAfterChange({
        previousIds: ['a', 'b', 'c', 'd', 'e', 'f'],
        nextIds: ['a', 'b', 'c', 'd', 'e'],
        previousPageIndex: 1,
        loggedHabitId: 'f',
      })
    ).toBe(0)

    expect(
      resolveRemainingFocusPageAfterChange({
        previousIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
        nextIds: ['a', 'b', 'c', 'd', 'e', 'g'],
        previousPageIndex: 1,
        loggedHabitId: 'f',
      })
    ).toBe(1)
  })

  it('keeps the page that still contains a habit that remains open', () => {
    expect(
      resolveRemainingFocusPageAfterChange({
        previousIds: ['a', 'b', 'c', 'd', 'e', 'f'],
        nextIds: ['a', 'b', 'c', 'd', 'e', 'f'],
        previousPageIndex: 1,
        loggedHabitId: 'f',
      })
    ).toBe(1)
  })

  it('moves off an emptied last page to the nearest valid page', () => {
    expect(
      resolveRemainingFocusPageAfterChange({
        previousIds: queueOf(12).map((item) => item.habitId),
        nextIds: queueOf(10).map((item) => item.habitId),
        previousPageIndex: 2,
        loggedHabitId: null,
      })
    ).toBe(1)

    const page = presentRemainingFocusPage({
      queue: queueOf(10),
      pageIndex: 2,
    })
    expect(page.pageIndex).toBe(1)
    expect(page.visible).toHaveLength(5)
    expect(page.canGoNext).toBe(false)
    expect(page.canGoPrevious).toBe(true)
  })
})

describe('remaining-focus-pages — simulated Alpha queues', () => {
  it.each([
    { total: 4, pages: 1, lastPageSize: 4, showNav: false },
    { total: 6, pages: 2, lastPageSize: 1, showNav: true },
    { total: 8, pages: 2, lastPageSize: 3, showNav: true },
    { total: 12, pages: 3, lastPageSize: 2, showNav: true },
  ])(
    'scales for $total remaining habits ($pages pages)',
    ({ total, pages, lastPageSize, showNav }) => {
      const split = simulateFocusSplit(total)
      const queue = buildRemainingFocusQueue(split.remaining, split.remainingOverflow)
      expect(queue).toHaveLength(total)
      expect(countRemainingFocusPages(total)).toBe(pages)

      const first = presentRemainingFocusPage({ queue, pageIndex: 0 })
      expect(first.pageCount).toBe(pages)
      expect(first.visible).toHaveLength(Math.min(total, REMAINING_FOCUS_PREVIEW_LIMIT))
      expect(first.canGoPrevious).toBe(false)
      expect(first.canGoNext).toBe(showNav)

      const last = presentRemainingFocusPage({ queue, pageIndex: pages - 1 })
      expect(last.pageIndex).toBe(pages - 1)
      expect(last.visible).toHaveLength(lastPageSize)
      expect(last.visible.length).toBeGreaterThan(0)
      expect(last.canGoNext).toBe(false)
      expect(last.canGoPrevious).toBe(showNav)

      if (showNav) {
        expect(first.pageLabel).toBe(`1–5 of ${total}`)
        expect(last.pageLabel).toBe(
          `${(pages - 1) * REMAINING_FOCUS_PREVIEW_LIMIT + 1}–${total} of ${total}`
        )
      } else {
        expect(first.pageLabel).toBeNull()
      }
    }
  )

  it('walks Previous/Next across a 12-habit queue without empty pages', () => {
    const split = simulateFocusSplit(12)
    const queue = buildRemainingFocusQueue(split.remaining, split.remainingOverflow)

    let pageIndex = 0
    const seen: string[][] = []

    for (let step = 0; step < 3; step += 1) {
      const page = presentRemainingFocusPage({ queue, pageIndex })
      expect(page.visible.length).toBeGreaterThan(0)
      seen.push(page.visible.map((item) => item.habitId))
      if (!page.canGoNext) {
        break
      }
      pageIndex = presentRemainingFocusPage({ queue, pageIndex: page.pageIndex + 1 }).pageIndex
    }

    expect(seen).toEqual([
      ['h1', 'h2', 'h3', 'h4', 'h5'],
      ['h6', 'h7', 'h8', 'h9', 'h10'],
      ['h11', 'h12'],
    ])

    for (let step = 0; step < 3; step += 1) {
      const page = presentRemainingFocusPage({ queue, pageIndex })
      if (!page.canGoPrevious) {
        break
      }
      pageIndex = presentRemainingFocusPage({ queue, pageIndex: page.pageIndex - 1 }).pageIndex
    }

    expect(pageIndex).toBe(0)
  })

  it('simulates logging through a 12-habit queue without landing on an empty page', () => {
    let ids = queueOf(12).map((item) => item.habitId)
    let pageIndex = 2

    // Log last habit on last page → still on last page with the remaining card
    pageIndex = resolveRemainingFocusPageAfterChange({
      previousIds: ids,
      nextIds: ids.slice(0, -1),
      previousPageIndex: pageIndex,
      loggedHabitId: 'h12',
    })
    ids = ids.slice(0, -1)
    expect(pageIndex).toBe(2)
    expect(
      presentRemainingFocusPage({ queue: ids.map(stubRecommendation), pageIndex }).visible.map(
        (item) => item.habitId
      )
    ).toEqual(['h11'])

    // Log the only habit left on that page → clamp to previous page
    pageIndex = resolveRemainingFocusPageAfterChange({
      previousIds: ids,
      nextIds: ids.slice(0, -1),
      previousPageIndex: pageIndex,
      loggedHabitId: 'h11',
    })
    ids = ids.slice(0, -1)
    expect(pageIndex).toBe(1)
    expect(
      presentRemainingFocusPage({ queue: ids.map(stubRecommendation), pageIndex }).visible
    ).toHaveLength(5)

    // Log a habit that stays in Remaining → preserve its page
    pageIndex = resolveRemainingFocusPageAfterChange({
      previousIds: ids,
      nextIds: ids,
      previousPageIndex: pageIndex,
      loggedHabitId: 'h8',
    })
    expect(pageIndex).toBe(1)
  })
})
