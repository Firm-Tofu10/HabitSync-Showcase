import { describe, expect, it } from 'vitest'

import type { ConsistencyStreakResult } from '@/lib/consistency'

import {
  resolveHierarchicalStreakPresentation,
  resolveOpportunityProgressPresentation,
  resolveSharedStreakHierarchyPresentation,
} from './hierarchical-streak'

function streak(
  partial: Pick<ConsistencyStreakResult, 'frequency' | 'currentStreak' | 'targetCount'> &
    Partial<ConsistencyStreakResult>
): ConsistencyStreakResult {
  return {
    longestStreak: partial.currentStreak,
    currentWindowSatisfied: partial.currentWindowSatisfied ?? false,
    currentWindowProgressCount: partial.currentWindowProgressCount ?? 0,
    vacationWindowsExcluded: 0,
    ...partial,
  }
}

describe('resolveHierarchicalStreakPresentation — fixed-duration daily hierarchy', () => {
  it('decomposes daily streaks into fixed weeks + remainder days', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'daily',
        currentStreak: 16,
        targetCount: 1,
      }),
      activeStreak: 16,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['2 weeks', '2 days'])
    expect(presentation.compactLabel).toBe('16 days')
    expect(presentation.primaryLabel).toBe('2 weeks')
    expect(presentation.calendarHierarchyUnavailable).toBe(true)
    expect(presentation.opportunityProgress).toBeNull()
  })

  it('decomposes 23 days into 3 weeks + 2 days', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'daily',
        currentStreak: 23,
        targetCount: 1,
      }),
      activeStreak: 23,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['3 weeks', '2 days'])
  })

  it('hides a zero day remainder (7 days → 1 week only)', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'daily',
        currentStreak: 7,
        targetCount: 1,
      }),
      activeStreak: 7,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['1 week'])
  })

  it('keeps sub-week daily streaks as days only', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'daily',
        currentStreak: 6,
        targetCount: 1,
      }),
      activeStreak: 6,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['6 days'])
  })

  it('does not introduce calendar years/months for long daily streaks', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'daily',
        currentStreak: 400,
        targetCount: 1,
      }),
      activeStreak: 400,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['57 weeks', '1 day'])
    expect(presentation.levels.some((level) => level.unit === 'year' || level.unit === 'month')).toBe(
      false
    )
  })

  it('does not decompose weekly opportunity streaks into days', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'weekly',
        currentStreak: 4,
        targetCount: 2,
        currentWindowProgressCount: 1,
      }),
      activeStreak: 2,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['4 weeks'])
    expect(presentation.levels.some((level) => level.unit === 'day')).toBe(false)
    expect(presentation.opportunityProgress).toEqual({
      progressCount: 1,
      targetCount: 2,
      blocks: '■□',
      label: '1 / 2 this week',
      windowLabel: 'this week',
    })
  })

  it('does not decompose monthly opportunity streaks', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'monthly',
        currentStreak: 14,
        targetCount: 4,
        currentWindowProgressCount: 2,
      }),
      activeStreak: 10,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['14 months'])
    expect(presentation.opportunityProgress?.label).toBe('2 / 4 this month')
  })

  it('decomposes Active Streak day fallback the same way', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: undefined,
      activeStreak: 23,
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['3 weeks', '2 days'])
    expect(presentation.primaryIcon).toBe('🔥')
    expect(presentation.isOpportunityBased).toBe(false)
  })

  it('hides zero streak levels and keeps opportunity progress independent', () => {
    const presentation = resolveHierarchicalStreakPresentation({
      consistencyStreak: streak({
        frequency: 'weekly',
        currentStreak: 0,
        targetCount: 3,
        currentWindowProgressCount: 2,
      }),
      activeStreak: 0,
    })

    expect(presentation.levels).toEqual([])
    expect(presentation.primaryIcon).toBe('🧊')
    expect(presentation.compactLabel).toBe('0 weeks')
    expect(presentation.opportunityProgress?.blocks).toBe('■■□')
  })
})

describe('resolveSharedStreakHierarchyPresentation', () => {
  it('keeps Shared Streak week periods on one native unit', () => {
    const presentation = resolveSharedStreakHierarchyPresentation({
      sharedStreakLength: 42,
      periodUnit: 'week',
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['42 weeks'])
    expect(presentation.compactLabel).toBe('42 weeks')
  })

  it('decomposes Shared Streak day periods into fixed weeks + days', () => {
    const presentation = resolveSharedStreakHierarchyPresentation({
      sharedStreakLength: 16,
      periodUnit: 'day',
    })

    expect(presentation.levels.map((level) => level.label)).toEqual(['2 weeks', '2 days'])
    expect(presentation.compactLabel).toBe('16 days')
  })
})

describe('resolveOpportunityProgressPresentation', () => {
  it('omits progress for single-contribution daily opportunities', () => {
    expect(
      resolveOpportunityProgressPresentation(
        streak({ frequency: 'daily', currentStreak: 5, targetCount: 1 })
      )
    ).toBeNull()
  })

  it('formats HabitSync-style weekly multi-contribution progress', () => {
    expect(
      resolveOpportunityProgressPresentation(
        streak({
          frequency: 'weekly',
          currentStreak: 4,
          targetCount: 3,
          currentWindowProgressCount: 2,
        })
      )
    ).toMatchObject({
      blocks: '■■□',
      label: '2 / 3 this week',
    })
  })
})
