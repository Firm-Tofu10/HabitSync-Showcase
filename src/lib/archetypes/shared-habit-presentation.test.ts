import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  buildSharedHabitPresentation,
  withSharedHabitPresentation,
} from '@/lib/archetypes/shared-habit-presentation'

function baseInput(
  overrides: Partial<Parameters<typeof buildSharedHabitPresentation>[0]> = {}
) {
  return {
    archetypeId: 'custom' as const,
    habitHealth: {
      healthScore: 80,
      healthState: 'STABLE',
      expectationEvaluation: { state: 'satisfied' },
    } as HabitPlatformSummary['habitHealth'],
    habitConsistency: {
      currentStreak: 16,
      attendanceRate30d: 0.82,
      consistencyStreak: {
        frequency: 'daily',
        targetCount: 1,
        currentStreak: 16,
        longestStreak: 16,
        currentWindowSatisfied: true,
        currentWindowProgressCount: 1,
        vacationWindowsExcluded: 0,
      },
    } as HabitPlatformSummary['habitConsistency'],
    habitReadiness: {
      readinessScore: 70,
      readinessState: 'READY',
    } as HabitPlatformSummary['habitReadiness'],
    health: {
      overallScore: 80,
      consistency: 80,
      momentum: 80,
      followThrough: 80,
      volume: 80,
      recovery: 80,
    },
    coaching: {
      archetypeId: 'custom',
      primarySummary: 'Keep logging.',
      stateLabel: 'Stable',
      win: '',
      concern: '',
      focus: 'Mark today done.',
      wins: [],
      concerns: [],
    },
    currentFormLabel: 'Stable',
    currentFormDescription: 'Steady',
    activitySummary: {
      archetypeId: 'custom',
      title: 'Activity',
      metrics: [{ label: 'Current streak', value: '16 days', group: 'consistency' }],
      weekCount: 2,
      currentStreak: 16,
    },
    ...overrides,
  }
}

describe('shared habit presentation', () => {
  it('assembles shared strip labels and daily streak hierarchy once', () => {
    const shared = buildSharedHabitPresentation(baseInput())

    expect(shared.healthStateLabel).toBe('Healthy')
    expect(shared.habitDayLabel).toBe('Completed Today')
    expect(shared.consistencyRateLabel).toBe('82%')
    expect(shared.streak.levels.map((level) => level.label)).toEqual(['2 weeks', '2 days'])
    expect(shared.streak.compactLabel).toBe('16 days')
    expect(shared.formLabel).toBe('Stable')
    expect(shared.readinessStateLabel).toBe('Ready')
  })

  it('keeps weekly opportunity streaks as a single native level', () => {
    const shared = buildSharedHabitPresentation(
      baseInput({
        habitConsistency: {
          currentStreak: 1,
          attendanceRate30d: 0.5,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 4,
            longestStreak: 4,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 2,
            vacationWindowsExcluded: 0,
          },
        } as HabitPlatformSummary['habitConsistency'],
      })
    )

    expect(shared.streak.levels.map((level) => level.label)).toEqual(['4 weeks'])
    expect(shared.streak.opportunityProgress?.label).toBe('2 / 3 this week')
  })

  it('attaches sharedPresentation via withSharedHabitPresentation', () => {
    const summary = withSharedHabitPresentation({
      habitId: 'h1',
      habitName: 'Test',
      archetypeName: 'Custom',
      ...baseInput(),
      habitPerformance: {} as HabitPlatformSummary['habitPerformance'],
      habitSkill: {} as HabitPlatformSummary['habitSkill'],
      trainingIntent: {} as HabitPlatformSummary['trainingIntent'],
      habitCoaching: {} as HabitPlatformSummary['habitCoaching'],
    })

    expect(summary.sharedPresentation.healthScore).toBe(80)
    expect(summary.sharedPresentation.focusLine).toBe('Mark today done.')
  })

  it('uses habitHealth.healthScore even when legacy health.overallScore drifts', () => {
    const shared = buildSharedHabitPresentation(
      baseInput({
        habitHealth: {
          healthScore: 72,
          healthState: 'STABLE',
          expectationEvaluation: { state: 'satisfied' },
        } as HabitPlatformSummary['habitHealth'],
        health: {
          overallScore: 99,
          consistency: 80,
          momentum: 80,
          followThrough: 80,
          volume: 80,
          recovery: 80,
        },
      })
    )

    expect(shared.healthScore).toBe(72)
    expect(shared.healthScore).not.toBe(99)
  })
})
