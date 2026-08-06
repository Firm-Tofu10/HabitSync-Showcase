import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'

import {
  presentAlreadySatisfiedOptionalRecommendation,
  presentExpectationAwareFocusRecommendation,
  presentFulfilledExpectationDetail,
  presentFulfilledExpectationTitle,
  presentVacationOptionalRecommendation,
  resolveExpectationProgressNarration,
} from './expectation-status-messaging'

function baseSummary(
  overrides: Partial<HabitPlatformSummary> = {}
): HabitPlatformSummary {
  return {
    habitId: 'habit-1',
    habitName: 'SQL Practice',
    archetypeId: 'custom',
    archetypeName: 'Custom',
    health: { overallScore: 72, dimensions: [] },
    coaching: { focus: '', stateLabel: 'Stable', primarySummary: '' },
    currentFormLabel: 'Stable',
    currentFormDescription: '',
    activitySummary: {
      archetypeId: 'custom',
      title: 'Activity',
      metrics: [],
      weekCount: 0,
      monthCount: 0,
      currentStreak: 0,
      longestStreak: 0,
    },
    habitConsistency: {
      currentStreak: 1,
    } as HabitPlatformSummary['habitConsistency'],
    ...overrides,
  } as HabitPlatformSummary
}

describe('resolveExpectationProgressNarration', () => {
  it('prefers canonical consistencyStreak over Health evaluation', () => {
    const summary = baseSummary({
      habitConsistency: {
        currentStreak: 2,
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 3,
          currentStreak: 4,
          longestStreak: 6,
          currentWindowSatisfied: false,
          currentWindowProgressCount: 1,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
      habitHealth: {
        expectationEvaluation: {
          state: 'healthy_progress',
          progressCount: 2,
          targetCount: 3,
          useWeeklyCadence: true,
        },
      } as HabitPlatformSummary['habitHealth'],
    })

    expect(resolveExpectationProgressNarration(summary)).toMatchObject({
      progressCount: 1,
      targetCount: 3,
      cadenceLabel: 'weekly',
      source: 'canonical',
      currentWindowSatisfied: false,
    })
  })

  it('falls back to Health evaluation when no canonical streak exists', () => {
    const summary = baseSummary({
      habitHealth: {
        expectationEvaluation: {
          state: 'satisfied',
          progressCount: 3,
          targetCount: 3,
          useWeeklyCadence: true,
        },
      } as HabitPlatformSummary['habitHealth'],
    })

    expect(resolveExpectationProgressNarration(summary)).toMatchObject({
      progressCount: 3,
      targetCount: 3,
      cadenceLabel: 'weekly',
      source: 'health',
      currentWindowSatisfied: true,
    })
  })
})

describe('presentFulfilledExpectationTitle', () => {
  it('surfaces fulfilled window progress from the canonical streak', () => {
    const progress = resolveExpectationProgressNarration(
      baseSummary({
        habitConsistency: {
          currentStreak: 3,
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
    )

    expect(presentFulfilledExpectationTitle(progress, 'weekly')).toBe(
      'Weekly expectation fulfilled (3/3)'
    )
  })

  it('mentions vacation continuity in the detail line when windows were excluded', () => {
    const progress = resolveExpectationProgressNarration(
      baseSummary({
        habitConsistency: {
          currentStreak: 5,
          consistencyStreak: {
            frequency: 'daily',
            targetCount: 1,
            currentStreak: 5,
            longestStreak: 8,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 1,
            vacationWindowsExcluded: 2,
          },
        } as HabitPlatformSummary['habitConsistency'],
      })
    )

    expect(presentFulfilledExpectationDetail(progress)).toContain(
      'Streak continuity preserved across 2 vacation windows'
    )
  })
})

describe('presentExpectationAwareFocusRecommendation', () => {
  it('enriches expected_today with remaining progress', () => {
    const summary = baseSummary({
      habitConsistency: {
        currentStreak: 1,
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 3,
          currentStreak: 0,
          longestStreak: 2,
          currentWindowSatisfied: false,
          currentWindowProgressCount: 1,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(
      presentExpectationAwareFocusRecommendation({
        reason: 'expected_today',
        categoricalRecommendation: 'Expected today — highest remaining value.',
        summary,
      })
    ).toBe('Weekly expectation 1/3 — highest remaining value.')
  })

  it('keeps categorical copy when no progress signal is available', () => {
    expect(
      presentExpectationAwareFocusRecommendation({
        reason: 'expected_today',
        categoricalRecommendation: 'Expected today — highest remaining value.',
        summary: baseSummary(),
      })
    ).toBe('Expected today — highest remaining value.')
  })

  it('enriches alternative_fulfillment with shared target progress', () => {
    const summary = baseSummary({
      alternativeFulfillment: {
        clusterId: 'af-1',
        clusterLabel: 'Podcasts / Audiobooks',
        clusterProgress: 1,
        targetCount: 3,
        satisfied: false,
        isRepresentative: true,
        contributors: [],
      } as HabitPlatformSummary['alternativeFulfillment'],
    })

    expect(
      presentExpectationAwareFocusRecommendation({
        reason: 'alternative_fulfillment',
        categoricalRecommendation: 'Podcasts / Audiobooks — shared weekly target.',
        summary,
      })
    ).toBe('Podcasts / Audiobooks — shared target 1/3.')
  })
})

describe('Optional / vacation narration', () => {
  it('describes fulfilled windows on Already Satisfied Optional', () => {
    const summary = baseSummary({
      habitConsistency: {
        currentStreak: 4,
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

    expect(presentAlreadySatisfiedOptionalRecommendation(summary)).toBe(
      'Already done for this period (3/3)'
    )
  })

  it('reuses Capacity continuity language for vacation Optional', () => {
    expect(presentVacationOptionalRecommendation()).toBe(
      'Expectations paused — streak preserved'
    )
  })
})
