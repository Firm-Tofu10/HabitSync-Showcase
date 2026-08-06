import { describe, expect, it } from 'vitest'

import {
  formatCompletedTodayExpandLabel,
  presentCompletedTodayVisibleCount,
  resolveCompletedTodayGridModifier,
  shouldOfferCompletedTodayShowMore,
} from './completed-today-layout'

describe('completed-today-layout', () => {
  it('shows all cards through ten without expansion', () => {
    expect(presentCompletedTodayVisibleCount({ totalCount: 5, expanded: false })).toBe(5)
    expect(presentCompletedTodayVisibleCount({ totalCount: 10, expanded: false })).toBe(10)
    expect(shouldOfferCompletedTodayShowMore(10)).toBe(false)
  })

  it('collapses beyond ten until expanded', () => {
    expect(presentCompletedTodayVisibleCount({ totalCount: 12, expanded: false })).toBe(10)
    expect(presentCompletedTodayVisibleCount({ totalCount: 12, expanded: true })).toBe(12)
    expect(shouldOfferCompletedTodayShowMore(12)).toBe(true)
    expect(
      formatCompletedTodayExpandLabel({ expanded: false, totalCount: 12, visibleCount: 10 })
    ).toBe('Show more (2)')
  })

  it('prefers a single-row modifier for five or fewer visible cards', () => {
    expect(resolveCompletedTodayGridModifier(5)).toBe('single')
    expect(resolveCompletedTodayGridModifier(6)).toBe('multi')
  })
})
