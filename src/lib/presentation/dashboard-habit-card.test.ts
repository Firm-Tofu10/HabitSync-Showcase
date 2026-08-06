import { describe, expect, it } from 'vitest'

import type { HabitActivitySummary } from '@/lib/analytics/activity-summary'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { withSharedHabitPresentation } from '@/lib/archetypes/shared-habit-presentation'
import {
  formatCanonicalOrActiveStreakLabel,
  formatDashboardMetricValue,
  habitHasDashboardActivity,
  isGenericDashboardCoachingLine,
  prepareDashboardActivitySummary,
  resolveBuildingHistoryPresentationLabel,
  resolveDashboardCoachingPreview,
  resolveDashboardFocusLine,
  resolveDashboardStatusBadge,
  resolveDashboardStreakBadge,
  resolveDashboardTrustNote,
  shouldShowDashboardActivitySummary,
  shouldSoftenDashboardHealthScore,
} from '@/lib/presentation/dashboard-habit-card'

function basePlatformSummary(
  overrides: Partial<HabitPlatformSummary> = {}
): HabitPlatformSummary {
  return withSharedHabitPresentation({
    habitId: 'habit-1',
    habitName: 'Test Habit',
    archetypeId: 'custom',
    archetypeName: 'Custom',
    habitHealth: {
      healthState: 'STABLE',
    } as HabitPlatformSummary['habitHealth'],
    habitConsistency: {
      currentStreak: 0,
      attendanceRate30d: 0,
    } as HabitPlatformSummary['habitConsistency'],
    habitPerformance: {} as HabitPlatformSummary['habitPerformance'],
    habitSkill: {} as HabitPlatformSummary['habitSkill'],
    trainingIntent: {} as HabitPlatformSummary['trainingIntent'],
    habitReadiness: {
      readinessScore: 50,
      readinessState: 'READY',
    } as HabitPlatformSummary['habitReadiness'],
    habitCoaching: {} as HabitPlatformSummary['habitCoaching'],
    health: {
      overallScore: 72,
      consistency: 70,
      momentum: 70,
      followThrough: 70,
      volume: 70,
      recovery: 70,
    },
    coaching: {
      archetypeId: 'custom',
      focus: '',
      stateLabel: 'Stable',
      primarySummary: '',
      win: '',
      concern: '',
      wins: [],
      concerns: [],
    },
    currentFormLabel: 'Stable',
    currentFormDescription: 'Consistent with recent behavior.',
    activitySummary: {
      archetypeId: 'custom',
      title: 'Activity & Consistency',
      metrics: [
        { label: 'Current streak', value: '0 days', group: 'consistency' },
        { label: 'This week', value: '0', group: 'activity', sublabel: 'performed days' },
      ],
      weekCount: 0,
      monthCount: 0,
      currentStreak: 0,
      longestStreak: 0,
      status: 'no_recent_activity',
    },
    ...overrides,
  })
}

describe('dashboard-habit-card presentation', () => {
  it('detects generic coaching lines for dashboard suppression', () => {
    expect(isGenericDashboardCoachingLine('No urgent regressions flagged today.')).toBe(true)
    expect(isGenericDashboardCoachingLine('Focus on your next rep.')).toBe(false)
    expect(isGenericDashboardCoachingLine('')).toBe(true)
  })

  it('formats placeholder metric values with friendly empty-state copy', () => {
    expect(formatDashboardMetricValue('Last completion', 'No completions yet', 'learning')).toBe(
      'Ready for your first study block.'
    )
    expect(formatDashboardMetricValue('Current streak', '0 days', 'aim_training')).toBe(
      'Start today'
    )
  })

  it('hides duplicate activity summaries for water and learning cards', () => {
    expect(shouldShowDashboardActivitySummary('water_intake')).toBe(false)
    expect(shouldShowDashboardActivitySummary('learning')).toBe(false)
    expect(shouldShowDashboardActivitySummary('aim_training')).toBe(true)
  })

  it('returns friendly getting-started metrics when a habit has no history', () => {
    const summary = basePlatformSummary()
    const prepared = prepareDashboardActivitySummary(summary.activitySummary, summary)

    expect(prepared?.title).toBe('At a glance')
    expect(prepared?.metrics[0]?.value).toBe('Ready for your first checkoff.')
  })

  it('filters low-value dashboard metrics for active habits', () => {
    const activitySummary: HabitActivitySummary = {
      archetypeId: 'aim_training',
      title: 'Activity & Consistency',
      metrics: [
        { label: 'This week', value: '3', group: 'activity', sublabel: 'training days' },
        { label: 'This month', value: '8', group: 'activity', sublabel: 'calendar month training days' },
        { label: 'Current streak', value: '2 days', group: 'consistency' },
        { label: 'Longest streak', value: '5 days', group: 'consistency' },
      ],
      weekCount: 3,
      monthCount: 8,
      currentStreak: 2,
      longestStreak: 5,
      status: 'active',
    }

    const prepared = prepareDashboardActivitySummary(
      activitySummary,
      basePlatformSummary({
        archetypeId: 'aim_training',
        activitySummary,
      })
    )

    expect(prepared?.metrics.map((metric) => metric.label)).toEqual([
      'This week',
      'Current streak',
    ])
  })

  it('uses focus fallback only when a habit has no activity', () => {
    const empty = basePlatformSummary({
      coaching: { focus: '', stateLabel: 'Stable', primarySummary: '' },
    })
    expect(resolveDashboardFocusLine(empty)).toBe('Mark today done when you complete this habit.')

    const active = basePlatformSummary({
      coaching: { focus: '', stateLabel: 'Stable', primarySummary: '' },
      activitySummary: {
        ...empty.activitySummary,
        currentStreak: 4,
        metrics: [{ label: 'Current streak', value: '4 days', group: 'consistency' }],
      },
    })
    expect(resolveDashboardFocusLine(active)).toBeNull()
  })

  it('suppresses generic aim coaching previews on the dashboard', () => {
    const summary = basePlatformSummary({
      archetypeId: 'aim_training',
      coaching: {
        focus: 'Train fundamentals.',
        stateLabel: 'Stable',
        primarySummary: 'No urgent regressions flagged today.',
      },
    })

    expect(resolveDashboardCoachingPreview(summary)).toBeNull()
    expect(habitHasDashboardActivity(summary)).toBe(false)
  })

  it('uses building history trust note for habits without logs', () => {
    const summary = basePlatformSummary({ habitName: 'TraderForge' })
    expect(resolveDashboardTrustNote(summary)).toContain('Building History')
    expect(shouldSoftenDashboardHealthScore(summary)).toBe(true)
    expect(resolveDashboardStatusBadge(summary)).toBe('building_history')
  })

  it('uses friendlier building history labels based on evidence depth', () => {
    const summary = basePlatformSummary({
      habitName: 'TraderForge',
      habitConsistency: {
        activeDaysThisMonth: 3,
      } as HabitPlatformSummary['habitConsistency'],
      activitySummary: {
        ...basePlatformSummary().activitySummary,
        weekCount: 1,
        currentStreak: 1,
        metrics: [{ label: 'This week', value: '1', group: 'activity' }],
      },
    })

    expect(resolveBuildingHistoryPresentationLabel(summary)).toBe('First week of tracking')
  })

  it('renders the streak badge directly from the Consistency Engine result — no dashboard computation', () => {
    const noStreak = basePlatformSummary({
      habitConsistency: { currentStreak: 0 } as HabitPlatformSummary['habitConsistency'],
    })
    expect(resolveDashboardStreakBadge(noStreak)).toEqual({
      icon: '🧊',
      label: '0 days',
      kind: 'active',
    })

    const oneDay = basePlatformSummary({
      habitConsistency: { currentStreak: 1 } as HabitPlatformSummary['habitConsistency'],
    })
    expect(resolveDashboardStreakBadge(oneDay)).toEqual({
      icon: '🔥',
      label: '1 day',
      kind: 'active',
    })

    const twelveDays = basePlatformSummary({
      habitConsistency: { currentStreak: 12 } as HabitPlatformSummary['habitConsistency'],
    })
    expect(resolveDashboardStreakBadge(twelveDays)).toEqual({
      icon: '🔥',
      label: '12 days',
      kind: 'active',
    })
  })

  it('displays opportunity streak when a canonical window streak is present', () => {
    const summary = basePlatformSummary({
      habitConsistency: {
        currentStreak: 1,
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 3,
          currentStreak: 4,
          longestStreak: 6,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 3,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(resolveDashboardStreakBadge(summary)).toEqual({
      icon: '🔥',
      label: '4 weeks',
      kind: 'consistency',
    })
  })

  it('displays Active Streak when no canonical Streak was computed', () => {
    const summary = basePlatformSummary({
      habitConsistency: {
        currentStreak: 7,
        consistencyStreak: undefined,
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(resolveDashboardStreakBadge(summary)).toEqual({
      icon: '🔥',
      label: '7 days',
      kind: 'active',
    })
  })

  it('shows opportunity streak of 0 weeks when current window is open but no prior weeks', () => {
    const summary = basePlatformSummary({
      habitConsistency: {
        currentStreak: 2,
        consistencyStreak: {
          frequency: 'daily',
          targetCount: 1,
          currentStreak: 0,
          longestStreak: 5,
          currentWindowSatisfied: false,
          currentWindowProgressCount: 0,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(resolveDashboardStreakBadge(summary)).toEqual({
      icon: '🧊',
      label: '0 days',
      kind: 'consistency',
    })
  })

  it('uses shared-streak contribution length on AF day-cluster cards', () => {
    const summary = basePlatformSummary({
      habitConsistency: {
        currentStreak: 2,
      } as HabitPlatformSummary['habitConsistency'],
      alternativeFulfillment: {
        clusterId: 'c1',
        clusterLabel: 'Podcasts / Reading',
        clusterProgress: 1,
        targetCount: 1,
        satisfied: true,
        isRepresentative: true,
        contributors: [],
        aggregationType: 'days',
        streakContribution: {
          sharedStreakDays: 50,
          periodUnit: 'day',
          activityUnit: 'day',
          rows: [
            { key: 'reading', label: 'Reading', days: 30, percent: 60, kind: 'member' },
            { key: 'podcasts', label: 'Podcasts', days: 20, percent: 40, kind: 'member' },
          ],
        },
      },
    })

    expect(resolveDashboardStreakBadge(summary)).toEqual({
      icon: '🔥',
      label: '50 days',
      kind: 'active',
    })
  })

  it('formats shared weekly streak contribution in weeks', () => {
    const summary = basePlatformSummary({
      habitConsistency: {
        currentStreak: 2,
      } as HabitPlatformSummary['habitConsistency'],
      alternativeFulfillment: {
        clusterId: 'c1',
        clusterLabel: 'Podcasts / Reading / Audiobooks',
        clusterProgress: 3,
        targetCount: 3,
        satisfied: true,
        isRepresentative: true,
        contributors: [],
        aggregationType: 'sessions',
        streakContribution: {
          sharedStreakDays: 42,
          periodUnit: 'week',
          activityUnit: 'session',
          rows: [
            { key: 'reading', label: 'Reading / Audiobooks', days: 50, percent: 71, kind: 'member' },
            { key: 'podcasts', label: 'Podcasts', days: 20, percent: 29, kind: 'member' },
          ],
        },
      },
    })

    expect(resolveDashboardStreakBadge(summary)).toEqual({
      icon: '🔥',
      label: '42 weeks',
      kind: 'active',
    })
  })
})

describe('formatCanonicalOrActiveStreakLabel', () => {
  it('formats Active Streak in day units', () => {
    expect(
      formatCanonicalOrActiveStreakLabel({
        consistencyStreak: undefined,
        activeStreak: 5,
      })
    ).toBe('5 days')
  })

  it('formats opportunity streak in week units when canonical weekly streak exists', () => {
    expect(
      formatCanonicalOrActiveStreakLabel({
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 3,
          currentStreak: 4,
          longestStreak: 6,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 3,
          vacationWindowsExcluded: 0,
        },
        activeStreak: 1,
      })
    ).toBe('4 weeks')
  })
})

describe('prepareDashboardActivitySummary — Aim opportunity Current streak', () => {
  it('rewrites Aim Current streak to opportunity units when a canonical streak is present', () => {
    const platform = basePlatformSummary({
      archetypeId: 'aim_training',
      habitConsistency: {
        currentStreak: 2,
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 5,
          currentStreak: 3,
          longestStreak: 5,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 5,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
      activitySummary: {
        archetypeId: 'aim_training',
        title: 'Activity & Consistency',
        metrics: [
          { label: 'This week', value: '4', group: 'activity', sublabel: 'training days' },
          { label: 'Current streak', value: '2 days', group: 'consistency' },
          { label: 'Longest streak', value: '10 days', group: 'consistency' },
        ],
        weekCount: 4,
        monthCount: 12,
        currentStreak: 2,
        longestStreak: 10,
      },
    })

    const prepared = prepareDashboardActivitySummary(platform.activitySummary, platform)
    expect(prepared?.metrics.find((m) => m.label === 'Current streak')?.value).toBe('3 weeks')
  })
})
