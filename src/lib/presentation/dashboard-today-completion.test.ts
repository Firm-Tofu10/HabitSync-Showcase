import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'

import {
  hasDashboardCompletedToday,
  resolveDashboardTodayCompletionBadge,
  resolveDashboardTodayCompletionPresentation,
  summarizeTodaysFocusProgress,
} from './dashboard-today-completion'

function baseSummary(overrides: Partial<HabitPlatformSummary> = {}): HabitPlatformSummary {
  return {
    habitId: 'habit-1',
    habitName: 'Aim Training',
    archetypeId: 'aim_training',
    archetypeName: 'Aim Training',
    health: { overallScore: 80, dimensions: [] },
    coaching: { focus: '', stateLabel: 'Stable', primarySummary: '' },
    currentFormLabel: 'Stable',
    currentFormDescription: '',
    habitConsistency: {
      lastActiveDate: '2026-07-12',
    } as HabitPlatformSummary['habitConsistency'],
    activitySummary: {
      archetypeId: 'aim_training',
      title: 'Aim Training',
      metrics: [],
      weekCount: 2,
      monthCount: 4,
      currentStreak: 2,
      longestStreak: 2,
    },
    ...overrides,
  } as HabitPlatformSummary
}

describe('dashboard-today-completion', () => {
  it('shows Logged Today badge when Habit Day RE is complete via daily activity', () => {
    expect(resolveDashboardTodayCompletionBadge(baseSummary(), '2026-07-12')).toBe('Logged Today')
    expect(
      resolveDashboardTodayCompletionBadge(
        baseSummary({
          habitConsistency: { lastActiveDate: '2026-07-11' } as HabitPlatformSummary['habitConsistency'],
        }),
        '2026-07-12'
      )
    ).toBeNull()
  })

  it('does not treat weekly-only habits as Habit Day complete from activity (RE inventory empty)', () => {
    const boot = baseSummary({
      habitId: 'boot',
      habitName: 'Boot.dev',
      archetypeId: 'learning',
      archetypeName: 'Learning',
      habitConsistency: {
        lastActiveDate: '2026-07-12',
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(hasDashboardCompletedToday(boot, '2026-07-12')).toBe(false)
    expect(resolveDashboardTodayCompletionBadge(boot, '2026-07-12')).toBeNull()
    expect(resolveDashboardTodayCompletionPresentation(boot, '2026-07-12').completedToday).toBe(
      false
    )
  })

  it('updates learning and custom primary actions after Habit Day RE completion', () => {
    const learning = resolveDashboardTodayCompletionPresentation(
      baseSummary({
        habitName: 'HabitSync Development',
        archetypeId: 'learning',
        archetypeName: 'Learning',
      }),
      '2026-07-12'
    )
    expect(learning.completionBadgeLabel).toBe('Logged Today')
    expect(learning.primaryActionLabel).toBe('Log Another Session')

    // Podcasts defaults to daily HabitExpectation — Habit Day RE inventory is non-empty.
    const checkoff = resolveDashboardTodayCompletionPresentation(
      baseSummary({
        habitName: 'Podcasts',
        archetypeId: 'custom',
        archetypeName: 'Custom',
        checkoffDayOutcome: 'yes',
        habitConsistency: {
          lastActiveDate: '2026-07-12',
        } as HabitPlatformSummary['habitConsistency'],
      }),
      '2026-07-12'
    )
    expect(checkoff.completionBadgeLabel).toBe('Yes')
    expect(checkoff.primaryActionDisabled).toBe(true)
  })

  it('completes workdays checkoff Habit Day on Outcome Logging Yes', () => {
    const checkoff = resolveDashboardTodayCompletionPresentation(
      baseSummary({
        habitName: 'On Time to Work',
        archetypeId: 'custom',
        archetypeName: 'Custom',
        checkoffDayOutcome: 'yes',
        habitConsistency: {
          lastActiveDate: '2026-07-12',
        } as HabitPlatformSummary['habitConsistency'],
      }),
      '2026-07-12'
    )
    expect(checkoff.completedToday).toBe(true)
    expect(checkoff.completionBadgeLabel).toBe('Yes')
  })

  it('treats checkoff No as answered but not Completed Today', () => {
    const checkoff = resolveDashboardTodayCompletionPresentation(
      baseSummary({
        archetypeId: 'custom',
        archetypeName: 'Custom',
        habitName: 'Podcasts',
        checkoffDayOutcome: 'no',
        habitConsistency: {
          lastActiveDate: '2026-07-11',
        } as HabitPlatformSummary['habitConsistency'],
      }),
      '2026-07-12'
    )

    expect(checkoff.completedToday).toBe(false)
    expect(checkoff.completionBadgeLabel).toBe('Not Today')
    expect(checkoff.primaryActionDisabled).toBe(true)
    expect(checkoff.primaryActionLabel).toBe('Not Today')
  })

  it('does not complete Water Habit Day when daily streak is unsatisfied despite logging (evidence ≠ success)', () => {
    const water = baseSummary({
      habitId: 'water',
      habitName: 'Water Intake',
      archetypeId: 'water_intake',
      habitConsistency: {
        lastActiveDate: '2026-07-12',
        consistencyStreak: {
          frequency: 'daily',
          targetCount: 1,
          currentStreak: 0,
          longestStreak: 3,
          currentWindowSatisfied: false,
          currentWindowProgressCount: 0,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(hasDashboardCompletedToday(water, '2026-07-12')).toBe(false)
    expect(resolveDashboardTodayCompletionBadge(water, '2026-07-12')).toBeNull()
  })

  it('summarizes todays focus progress from Habit Day RE (C7 Stage 3B)', () => {
    const progress = summarizeTodaysFocusProgress(
      [
        { summary: baseSummary({ habitId: 'a' }), href: '/habit/a/overview' },
        {
          summary: baseSummary({
            habitId: 'b',
            habitConsistency: { lastActiveDate: '2026-07-11' } as HabitPlatformSummary['habitConsistency'],
          }),
          href: '/habit/b/overview',
        },
      ],
      '2026-07-12'
    )

    expect(progress).toEqual({ completed: 1, total: 2, percent: 50 })
  })
})
