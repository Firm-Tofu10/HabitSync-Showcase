import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  buildDashboardGoalSections,
  selectTodaysFocusHabits,
  TODAYS_FOCUS_MAX,
} from './dashboard-ia'
import type { DashboardNavigableSummary } from './dashboard-portfolio-groups'

function makeNavigable(
  habitId: string,
  habitName: string,
  overrides: Partial<HabitPlatformSummary> = {}
): DashboardNavigableSummary {
  return {
    href: `/habit/${habitId}`,
    summary: {
      habitId,
      habitName,
      archetypeId: 'learning',
      archetypeName: 'Learning',
      health: { overallScore: 70, dimensions: [] },
      coaching: { focus: 'Study today', stateLabel: 'Building', primarySummary: '' },
      currentFormLabel: 'Building',
      currentFormDescription: '',
      habitConsistency: {
        habitId,
        archetypeId: 'learning',
        referenceDate: '2026-07-12',
        currentStreak: 2,
        longestStreak: 2,
        attendanceRate7d: 0.5,
        attendanceRate30d: 0.5,
        attendanceRate90d: 0.5,
        longTermConsistencyScore: 0.5,
        activeDaysThisWeek: 2,
        activeDaysThisMonth: 2,
        averageGapDays: null,
        longestGapDays30d: 0,
        daysSinceLastActive: 1,
        lastActiveDate: '2026-07-11',
        confidence: 0.8,
        evidence: {
          evaluatedAt: '2026-07-12',
          primaryActiveDayCount: 2,
          components: [],
          inputsSummary: {},
        },
        engineVersion: 'consistency-v1',
      },
      activitySummary: {
        archetypeId: 'learning',
        title: 'Learning Activity',
        metrics: [{ label: 'Current streak', value: '2 days', group: 'consistency' }],
        weekCount: 2,
        monthCount: 2,
        currentStreak: 2,
        longestStreak: 2,
        status: 'building',
      },
      ...overrides,
    } as HabitPlatformSummary,
  }
}

describe('dashboard-ia', () => {
  it('selects active-today habits first for focus', () => {
    const active = makeNavigable('h-1', 'Boot.dev')
    const recent = makeNavigable('h-2', 'Water Intake', {
      habitConsistency: {
        ...makeNavigable('h-2', 'Water Intake').summary.habitConsistency,
        lastActiveDate: '2026-07-12',
      },
    })

    const focus = selectTodaysFocusHabits({
      navigableSummaries: [active, recent],
      groupedSummaries: {
        active_today: [active],
        recently_active: [recent],
        new_habits: [],
      },
      goalIndex: null,
      habits: [
        {
          id: 'h-1',
          name: 'Boot.dev',
          activity_archetype_id: 'learning',
          archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
        } as never,
        {
          id: 'h-2',
          name: 'Water Intake',
          activity_archetype_id: 'water_intake',
          archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
        } as never,
      ],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus[0]?.summary.habitId).toBe('h-1')
    expect(focus.length).toBeLessThanOrEqual(TODAYS_FOCUS_MAX)
  })

  it('caps focus selection at five habits', () => {
    const items = Array.from({ length: 7 }, (_, index) =>
      makeNavigable(`h-${index}`, `Habit ${index}`)
    )

    const focus = selectTodaysFocusHabits({
      navigableSummaries: items,
      groupedSummaries: {
        active_today: items,
        recently_active: [],
        new_habits: [],
      },
      goalIndex: null,
      habits: items.map(
        (item, index) =>
          ({
            id: item.summary.habitId,
            name: item.summary.habitName,
            activity_archetype_id: 'custom',
            archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
          }) as never
      ),
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(focus).toHaveLength(TODAYS_FOCUS_MAX)
  })

  it('groups navigable habits under goal portfolios', () => {
    const boot = makeNavigable('boot', 'Boot.dev')
    const sections = buildDashboardGoalSections({
      goalPortfolios: [
        {
          goal: {
            id: 'goal-1',
            userId: 'user-1',
            title: 'Cybersecurity Career',
            description: '',
            status: 'active',
            createdAt: '2026-07-01T00:00:00.000Z',
            completedAt: null,
            archivedAt: null,
            displayOrder: 0,
            config: {},
          },
          members: [
            {
              habitId: 'boot',
              habitName: 'Boot.dev',
              isActive: true,
              platformSummary: boot.summary,
              healthLabel: 'Healthy',
              overviewHref: '/habit/boot',
              latestActivityLabel: 'Today',
            },
          ],
          counts: {
            totalHabits: 1,
            activeHabits: 1,
            completedHabits: 0,
            retiredHabits: 0,
          },
          latestActivityLabel: 'Today',
          previewHabitNames: ['Boot.dev'],
          goalHealth: {
            goalId: 'goal-1',
            referenceDate: '2026-07-12',
            overallStatus: 'strong',
            memberHabits: [],
            evidence: [],
            contributingHabits: [],
            strongestHabits: [],
            weakestHabits: [],
            healthyCount: 1,
            attentionCount: 0,
            dormantCount: 0,
            confidence: 1,
            generatedAt: '2026-07-12T00:00:00.000Z',
          },
          completionGroups: [],
        },
      ],
      navigableSummaries: [boot],
      habits: [
        {
          id: 'boot',
          name: 'Boot.dev',
          activity_archetype_id: 'learning',
          archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
        } as never,
      ],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(sections).toHaveLength(1)
    expect(sections[0]?.habits).toHaveLength(1)
    expect(sections[0]?.portfolio.goal.title).toBe('Cybersecurity Career')
  })

  it('excludes retired habits from goal sections and expected-today counts', () => {
    const active = makeNavigable('boot', 'Boot.dev')
    const retired = makeNavigable('gym', 'Gym')

    const sections = buildDashboardGoalSections({
      goalPortfolios: [
        {
          goal: {
            id: 'goal-1',
            userId: 'user-1',
            title: 'Physical Fitness',
            description: '',
            status: 'active',
            createdAt: '2026-07-01T00:00:00.000Z',
            completedAt: null,
            archivedAt: null,
            displayOrder: 1,
            config: {},
          },
          members: [
            {
              habitId: 'boot',
              habitName: 'Boot.dev',
              isActive: true,
              platformSummary: active.summary,
              healthLabel: 'Healthy',
              overviewHref: '/habit/boot',
              latestActivityLabel: 'Today',
            },
            {
              habitId: 'gym',
              habitName: 'Gym',
              isActive: false,
              platformSummary: retired.summary,
              healthLabel: 'Healthy',
              overviewHref: '/habit/gym',
              latestActivityLabel: 'Yesterday',
            },
          ],
          counts: {
            totalHabits: 2,
            activeHabits: 1,
            completedHabits: 0,
            retiredHabits: 1,
          },
          latestActivityLabel: 'Today',
          previewHabitNames: ['Boot.dev', 'Gym'],
          goalHealth: {
            goalId: 'goal-1',
            referenceDate: '2026-07-12',
            overallStatus: 'strong',
            memberHabits: [],
            evidence: [],
            contributingHabits: [],
            strongestHabits: [],
            weakestHabits: [],
            healthyCount: 1,
            attentionCount: 0,
            dormantCount: 0,
            confidence: 1,
            generatedAt: '2026-07-12T00:00:00.000Z',
          },
          completionGroups: [],
        },
      ],
      navigableSummaries: [active, retired],
      habits: [
        {
          id: 'boot',
          name: 'Boot.dev',
          activity_archetype_id: 'learning',
          archetype_config: { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
        } as never,
        {
          id: 'gym',
          name: 'Gym',
          activity_archetype_id: 'custom',
          archetype_config: { portfolioCadence: { preset: 'weekly', daysPerWeek: 1 } },
          is_active: false,
        } as never,
      ],
      referenceDate: '2026-07-12',
      timezone: 'America/Denver',
    })

    expect(sections[0]?.habits).toHaveLength(1)
    expect(sections[0]?.habits[0]?.summary.habitId).toBe('boot')
    expect(sections[0]?.expectedTodayCount).toBe(1)
  })
})
