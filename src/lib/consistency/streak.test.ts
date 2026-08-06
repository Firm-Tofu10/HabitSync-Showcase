import { describe, expect, it } from 'vitest'

import {
  computeConsistencyStreak,
  computeLongestStreak,
  shiftDateKey,
} from './streak'

describe('computeConsistencyStreak', () => {
  it('counts consecutive days ending today', () => {
    expect(
      computeConsistencyStreak(['2026-06-02', '2026-06-03', '2026-06-04'], {
        referenceDate: '2026-06-04',
      })
    ).toBe(3)
  })

  it('does NOT reset to zero when today is missing (continues from most recent day)', () => {
    // Studied/logged 3 consecutive days ending yesterday; nothing today yet.
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(3)
  })

  it('requireToday=true returns 0 when today is inactive', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    expect(
      computeConsistencyStreak(active, { referenceDate: '2026-06-04', requireToday: true })
    ).toBe(3 - 3) // 0 — today not active
  })

  it('requireToday=true counts when today is active', () => {
    const active = ['2026-06-02', '2026-06-03', '2026-06-04']
    expect(
      computeConsistencyStreak(active, { referenceDate: '2026-06-04', requireToday: true })
    ).toBe(3)
  })

  it('stops at the first gap', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-04']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(1)
  })

  it('ignores future-dated activity relative to the reference date', () => {
    const active = ['2026-06-03', '2026-06-04', '2026-06-10']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(2)
  })

  it('deduplicates repeated dates', () => {
    const active = ['2026-06-04', '2026-06-04', '2026-06-03']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(2)
  })

  it('returns 0 for empty datasets', () => {
    expect(computeConsistencyStreak([], { referenceDate: '2026-06-04' })).toBe(0)
  })

  it('handles a single active day', () => {
    expect(
      computeConsistencyStreak(['2026-06-04'], { referenceDate: '2026-06-04' })
    ).toBe(1)
  })

  it('does not resurrect a stale streak beyond the fallback bound (ADR-028)', () => {
    // 3-day gap since the only active day — this is a real miss, not a
    // "haven't logged yet today" pause, so the bounded fallback returns 0.
    expect(
      computeConsistencyStreak(['2026-06-01'], { referenceDate: '2026-06-04' })
    ).toBe(0)
  })

  it('handles month boundaries', () => {
    // Non-leap Feb 2026 → 28 days.
    const active = ['2026-02-27', '2026-02-28', '2026-03-01']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-03-01' })).toBe(3)
  })

  it('handles year boundaries', () => {
    const active = ['2025-12-30', '2025-12-31', '2026-01-01']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-01-01' })).toBe(3)
  })
})

describe('computeConsistencyStreak — bounded ADR-002 fallback (maxFallbackGapDays)', () => {
  it('defaults to a 1-day bound (yesterday only)', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    // Gap of 1 day (yesterday inactive relative to referenceDate) still bridges.
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(3)
  })

  it('returns 0 once the gap exceeds the default bound', () => {
    const active = ['2026-05-30', '2026-05-31', '2026-06-01']
    // Gap of 3 days from the most recent active day to referenceDate.
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(0)
  })

  it('respects a caller-supplied larger bound', () => {
    const active = ['2026-05-30', '2026-05-31', '2026-06-01']
    expect(
      computeConsistencyStreak(active, { referenceDate: '2026-06-04', maxFallbackGapDays: 3 })
    ).toBe(3)
  })

  it('respects a caller-supplied smaller bound (0 disables the fallback entirely)', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    expect(
      computeConsistencyStreak(active, { referenceDate: '2026-06-04', maxFallbackGapDays: 0 })
    ).toBe(0)
  })

  it('Infinity restores the pre-freeze unbounded fallback', () => {
    const active = ['2026-01-01']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-04',
        maxFallbackGapDays: Infinity,
      })
    ).toBe(1)
  })

  it('requireToday=true is unaffected by the fallback bound', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-04',
        requireToday: true,
        maxFallbackGapDays: 10,
      })
    ).toBe(0)
  })
})

describe('shiftDateKey (timezone-safe)', () => {
  it('crosses month boundaries', () => {
    expect(shiftDateKey('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01')
  })

  it('crosses year boundaries', () => {
    expect(shiftDateKey('2026-01-01', -1)).toBe('2025-12-31')
  })
})

describe('computeLongestStreak', () => {
  it('finds the longest consecutive run regardless of order', () => {
    expect(
      computeLongestStreak([
        '2026-06-11',
        '2026-06-01',
        '2026-06-02',
        '2026-06-10',
        '2026-06-03',
      ])
    ).toBe(3)
  })

  it('returns 0 for empty and 1 for a single day', () => {
    expect(computeLongestStreak([])).toBe(0)
    expect(computeLongestStreak(['2026-06-04'])).toBe(1)
  })

  it('bridges vacation-only gaps without counting pause days (Contract C9)', () => {
    expect(
      computeLongestStreak(['2026-06-01', '2026-06-02', '2026-06-05'], {
        vacationDateKeys: ['2026-06-03', '2026-06-04'],
      })
    ).toBe(3)
  })
})

describe('computeConsistencyStreak — vacation transparency (Contract C9)', () => {
  it('Activity → Activity → Vacation → Vacation → Activity is one continuous Active Streak', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-05']
    const vacationDateKeys = ['2026-06-03', '2026-06-04']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-05',
        vacationDateKeys,
      })
    ).toBe(3)
  })

  it('does not count vacation days toward the streak length', () => {
    const active = ['2026-06-01', '2026-06-05']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-05',
        vacationDateKeys: ['2026-06-02', '2026-06-03', '2026-06-04'],
      })
    ).toBe(2)
  })

  it('preserves the streak while the reference date is still inside vacation', () => {
    const active = ['2026-06-01', '2026-06-02']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-04',
        vacationDateKeys: ['2026-06-03', '2026-06-04'],
      })
    ).toBe(2)
  })

  it('still bridges ADR-002 today-inactive after vacation ends', () => {
    // Last activity before vacation; first day back not logged yet.
    const active = ['2026-06-01', '2026-06-02']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-05',
        vacationDateKeys: ['2026-06-03', '2026-06-04'],
      })
    ).toBe(2)
  })

  it('does not treat a real miss before vacation as transparent', () => {
    const active = ['2026-06-01', '2026-06-02']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-05',
        vacationDateKeys: ['2026-06-04', '2026-06-05'],
      })
    ).toBe(0)
  })

  it('counts real activity logged on a vacation-labeled day', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-05']
    expect(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-05',
        vacationDateKeys: ['2026-06-03', '2026-06-04'],
      })
    ).toBe(4)
  })

  it('leaves non-vacation users unchanged when vacationDateKeys is omitted', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-04']
    expect(computeConsistencyStreak(active, { referenceDate: '2026-06-04' })).toBe(1)
  })
})
