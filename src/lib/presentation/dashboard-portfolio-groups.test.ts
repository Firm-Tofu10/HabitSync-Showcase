import { describe, expect, it } from 'vitest'

import {
  getHistoricalHabitMigrationRecord,
  isHabitBuildingHistoryRecord,
} from '@/lib/alpha/historical-habit-migration'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  classifyDashboardPortfolioGroup,
  groupDashboardNavigableSummaries,
  hasDashboardLoggedToday,
} from '@/lib/presentation/dashboard-portfolio-groups'
import { habitHasDashboardActivity } from '@/lib/presentation/dashboard-habit-card'

function baseHabit(overrides: Record<string, unknown> = {}) {
  return {
    id: 'habit-1',
    user_id: 'user-1',
    name: 'Boot.dev',
    activity_archetype_id: 'learning',
    archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
    created_at: '2026-07-12T00:00:00Z',
    is_active: true,
    ...overrides,
  } as never
}

function baseSummary(overrides: Partial<HabitPlatformSummary> = {}): HabitPlatformSummary {
  return {
    habitId: 'habit-1',
    habitName: 'Boot.dev',
    archetypeId: 'learning',
    archetypeName: 'Learning',
    health: { overallScore: 35, dimensions: [] },
    coaching: { focus: '', stateLabel: 'Building', primarySummary: '' },
    currentFormLabel: 'Building',
    currentFormDescription: '',
    habitConsistency: {
      habitId: 'habit-1',
      archetypeId: 'learning',
      referenceDate: '2026-07-12',
      currentStreak: 0,
      longestStreak: 0,
      attendanceRate7d: 0,
      attendanceRate30d: 0,
      attendanceRate90d: 0,
      longTermConsistencyScore: 0,
      activeDaysThisWeek: 0,
      activeDaysThisMonth: 0,
      averageGapDays: null,
      longestGapDays30d: 0,
      daysSinceLastActive: null,
      lastActiveDate: null,
      confidence: 0,
      evidence: {
        evaluatedAt: '2026-07-12',
        primaryActiveDayCount: 0,
        components: [],
        inputsSummary: {},
      },
      engineVersion: 'consistency-v1',
    },
    activitySummary: {
      archetypeId: 'learning',
      title: 'Learning Activity',
      metrics: [{ label: 'Current streak', value: '0 days', group: 'consistency' }],
      weekCount: 0,
      monthCount: 0,
      currentStreak: 0,
      longestStreak: 0,
      status: 'building',
    },
    ...overrides,
  } as HabitPlatformSummary
}

describe('historical habit migration records', () => {
  it('documents Boot.dev split as completed', () => {
    const entry = getHistoricalHabitMigrationRecord('Boot.dev')
    expect(entry?.disposition).toBe('split_completed')
    expect(entry?.logCount).toBe(11)
  })

  it('documents HabitSync as split-complete project habit', () => {
    const entry = getHistoricalHabitMigrationRecord('Cybersecurity Development')
    expect(entry?.habitName).toBe('HabitSync Development')
    expect(entry?.logCount).toBe(18)
  })

  it('marks zero-log habits as building history', () => {
    expect(isHabitBuildingHistoryRecord(getHistoricalHabitMigrationRecord('TraderForge'))).toBe(true)
    expect(isHabitBuildingHistoryRecord(getHistoricalHabitMigrationRecord('Water Intake'))).toBe(
      false
    )
  })
})

describe('dashboard portfolio groups', () => {
  it('classifies habits without history as new habits', () => {
    const summary = baseSummary()
    expect(habitHasDashboardActivity(summary)).toBe(false)
    expect(
      classifyDashboardPortfolioGroup(summary, baseHabit(), '2026-07-12', 'America/Denver')
    ).toBe('new_habits')
  })

  it('classifies expected habits with history but no log today as active today', () => {
    const summary = baseSummary({
      habitName: 'Water Intake',
      habitId: 'water-1',
      habitConsistency: {
        ...baseSummary().habitConsistency,
        lastActiveDate: '2026-07-11',
        currentStreak: 3,
      },
      activitySummary: {
        ...baseSummary().activitySummary,
        metrics: [
          { label: 'Today', value: '0 oz', group: 'activity' },
          { label: 'Current streak', value: '3 days', group: 'consistency' },
        ],
        currentStreak: 3,
        weekCount: 2,
      },
    })

    expect(
      classifyDashboardPortfolioGroup(
        summary,
        baseHabit({ id: 'water-1', name: 'Water Intake', activity_archetype_id: 'water_intake' }),
        '2026-07-12',
        'America/Denver'
      )
    ).toBe('active_today')
  })

  it('classifies habits already logged today as recently active', () => {
    const summary = baseSummary({
      habitConsistency: {
        ...baseSummary().habitConsistency,
        lastActiveDate: '2026-07-12',
        currentStreak: 4,
      },
      activitySummary: {
        ...baseSummary().activitySummary,
        currentStreak: 4,
        weekCount: 4,
        metrics: [{ label: 'Current streak', value: '4 days', group: 'consistency' }],
      },
    })

    expect(hasDashboardLoggedToday(summary, '2026-07-12')).toBe(true)
    expect(
      classifyDashboardPortfolioGroup(summary, baseHabit(), '2026-07-12', 'America/Denver')
    ).toBe('recently_active')
  })

  it('groups navigable summaries without hiding habits', () => {
    const grouped = groupDashboardNavigableSummaries(
      [
        { summary: baseSummary(), href: '/habits/habit-1' },
        {
          summary: baseSummary({
            habitId: 'water-1',
            habitName: 'Water Intake',
            habitConsistency: {
              ...baseSummary().habitConsistency,
              habitId: 'water-1',
              lastActiveDate: '2026-07-11',
            },
            activitySummary: {
              ...baseSummary().activitySummary,
              currentStreak: 2,
              weekCount: 2,
              metrics: [{ label: 'Current streak', value: '2 days', group: 'consistency' }],
            },
          }),
          href: '/habits/water-1',
        },
      ],
      [
        baseHabit(),
        baseHabit({ id: 'water-1', name: 'Water Intake', activity_archetype_id: 'water_intake' }),
      ],
      '2026-07-12',
      'America/Denver'
    )

    expect(grouped.new_habits).toHaveLength(1)
    expect(grouped.active_today).toHaveLength(1)
    expect(grouped.recently_active).toHaveLength(0)
  })
})
