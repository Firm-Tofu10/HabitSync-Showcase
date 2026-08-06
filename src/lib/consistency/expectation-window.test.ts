import { describe, expect, it } from 'vitest'

import {
  anchorInNextWindow,
  anchorInPriorWindow,
  resolveExpectationWindowRange,
} from './expectation-window'

describe('resolveExpectationWindowRange', () => {
  it('daily window is the single day itself', () => {
    expect(resolveExpectationWindowRange('daily', '2026-07-15')).toEqual({
      windowKey: '2026-07-15',
      windowStart: '2026-07-15',
      windowEnd: '2026-07-15',
    })
  })

  it('weekly window spans Monday through Sunday', () => {
    // 2026-07-15 is a Wednesday.
    expect(resolveExpectationWindowRange('weekly', '2026-07-15')).toEqual({
      windowKey: '2026-07-13',
      windowStart: '2026-07-13',
      windowEnd: '2026-07-19',
    })
  })

  it('monthly window spans the full calendar month', () => {
    expect(resolveExpectationWindowRange('monthly', '2026-07-15')).toEqual({
      windowKey: '2026-07',
      windowStart: '2026-07-01',
      windowEnd: '2026-07-31',
    })
  })

  it('monthly window handles a 30-day month', () => {
    expect(resolveExpectationWindowRange('monthly', '2026-04-10')).toEqual({
      windowKey: '2026-04',
      windowStart: '2026-04-01',
      windowEnd: '2026-04-30',
    })
  })

  it('monthly window handles February in a non-leap year', () => {
    expect(resolveExpectationWindowRange('monthly', '2026-02-10')).toEqual({
      windowKey: '2026-02',
      windowStart: '2026-02-01',
      windowEnd: '2026-02-28',
    })
  })

  it('monthly window handles February in a leap year', () => {
    expect(resolveExpectationWindowRange('monthly', '2028-02-10')).toEqual({
      windowKey: '2028-02',
      windowStart: '2028-02-01',
      windowEnd: '2028-02-29',
    })
  })

  it('monthly window handles a year boundary', () => {
    expect(resolveExpectationWindowRange('monthly', '2026-12-25')).toEqual({
      windowKey: '2026-12',
      windowStart: '2026-12-01',
      windowEnd: '2026-12-31',
    })
  })
})

describe('anchorInPriorWindow / anchorInNextWindow', () => {
  it('daily: prior/next anchors land in adjacent days', () => {
    expect(anchorInPriorWindow('2026-07-15')).toBe('2026-07-14')
    expect(anchorInNextWindow('2026-07-15')).toBe('2026-07-16')
  })

  it('weekly: prior anchor lands in the previous week, next anchor in the following week', () => {
    const { windowStart, windowEnd } = resolveExpectationWindowRange('weekly', '2026-07-15')
    const priorAnchor = anchorInPriorWindow(windowStart)
    const nextAnchor = anchorInNextWindow(windowEnd)

    expect(resolveExpectationWindowRange('weekly', priorAnchor)).toEqual({
      windowKey: '2026-07-06',
      windowStart: '2026-07-06',
      windowEnd: '2026-07-12',
    })
    expect(resolveExpectationWindowRange('weekly', nextAnchor)).toEqual({
      windowKey: '2026-07-20',
      windowStart: '2026-07-20',
      windowEnd: '2026-07-26',
    })
  })

  it('monthly: prior anchor lands in the previous month, next anchor in the following month', () => {
    const { windowStart, windowEnd } = resolveExpectationWindowRange('monthly', '2026-07-15')
    const priorAnchor = anchorInPriorWindow(windowStart)
    const nextAnchor = anchorInNextWindow(windowEnd)

    expect(resolveExpectationWindowRange('monthly', priorAnchor).windowKey).toBe('2026-06')
    expect(resolveExpectationWindowRange('monthly', nextAnchor).windowKey).toBe('2026-08')
  })

  it('monthly: crosses a year boundary correctly in both directions', () => {
    const { windowStart, windowEnd } = resolveExpectationWindowRange('monthly', '2026-01-15')
    expect(resolveExpectationWindowRange('monthly', anchorInPriorWindow(windowStart)).windowKey).toBe(
      '2025-12'
    )
    const { windowStart: decStart, windowEnd: decEnd } = resolveExpectationWindowRange(
      'monthly',
      '2026-12-15'
    )
    expect(resolveExpectationWindowRange('monthly', anchorInNextWindow(decEnd)).windowKey).toBe(
      '2027-01'
    )
    expect(windowEnd >= windowStart).toBe(true)
    expect(decEnd >= decStart).toBe(true)
  })
})
