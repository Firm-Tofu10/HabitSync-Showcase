import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'

import {
  isHabitExpectationSatisfied,
  resolveExpectationCompletionBadge,
  resolveHabitExpectationSatisfiedForMember,
} from './expectation-satisfaction'

function summaryWithExpectation(
  overrides: Partial<HabitPlatformSummary> = {}
): HabitPlatformSummary {
  return makeSummary({
    habitConsistency: {
      lastActiveDate: '2026-07-11',
    } as HabitPlatformSummary['habitConsistency'],
    habitHealth: {
      ...makeSummary().habitHealth,
      expectationEvaluation: {
        state: 'satisfied',
        baselineScore: 78,
        progressCount: 120,
        targetCount: 120,
        remainingPossible: 2,
        progressLabel: '120 / 120 min',
        suppressDailyRecencyPenalty: true,
        suppressLegacyAttention: true,
        useWeeklyCadence: true,
      },
    },
    ...overrides,
  })
}

describe('isHabitExpectationSatisfied', () => {
  it('returns true when expectation evaluation is satisfied', () => {
    expect(isHabitExpectationSatisfied(summaryWithExpectation(), '2026-07-12')).toBe(true)
  })

  it('falls back to logged on reference date', () => {
    const summary = makeSummary({
      habitConsistency: {
        lastActiveDate: '2026-07-12',
      } as HabitPlatformSummary['habitConsistency'],
    })
    expect(isHabitExpectationSatisfied(summary, '2026-07-12')).toBe(true)
  })

  it('does not reconcile from activity summary when evaluation undercounts sessions', () => {
    const summary = makeSummary({
      archetypeId: 'custom',
      habitConsistency: {
        lastActiveDate: '2026-07-11',
        activeDaysThisWeek: 1,
      } as HabitPlatformSummary['habitConsistency'],
      activitySummary: {
        ...makeSummary().activitySummary,
        archetypeId: 'custom',
        weekSessionCount: 3,
      },
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'healthy_progress',
          baselineScore: 72,
          progressCount: 1,
          targetCount: 3,
          remainingPossible: 2,
          progressLabel: '1 / 3 sessions',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: true,
        },
      },
    })

    expect(
      isHabitExpectationSatisfied(summary, '2026-07-12', {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
      })
    ).toBe(false)
  })

  it('returns true when progress count meets target even if state is not satisfied', () => {
    const summary = makeSummary({
      habitConsistency: {
        lastActiveDate: '2026-07-11',
        activeDaysThisWeek: 3,
      } as HabitPlatformSummary['habitConsistency'],
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'healthy_progress',
          baselineScore: 72,
          progressCount: 3,
          targetCount: 3,
          remainingPossible: 2,
          progressLabel: '3 / 3 sessions',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: true,
        },
      },
    })

    expect(isHabitExpectationSatisfied(summary, '2026-07-12')).toBe(true)
  })

  it('uses weekly expectation fallback when evaluation is missing', () => {
    const summary = makeSummary({
      habitConsistency: {
        lastActiveDate: '2026-07-11',
        activeDaysThisWeek: 3,
      } as HabitPlatformSummary['habitConsistency'],
    })

    expect(
      isHabitExpectationSatisfied(summary, '2026-07-12', {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'low',
        },
      })
    ).toBe(true)
  })

  it('resolves member satisfaction through the canonical helper', () => {
    const summary = makeSummary({
      habitConsistency: {
        lastActiveDate: '2026-07-11',
      } as HabitPlatformSummary['habitConsistency'],
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'healthy_progress',
          baselineScore: 72,
          progressCount: 3,
          targetCount: 3,
          remainingPossible: 2,
          progressLabel: '3 / 3 sessions',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: true,
        },
      },
    })

    expect(
      resolveHabitExpectationSatisfiedForMember({
        platformSummary: summary,
        habitName: 'Podcasts',
        archetypeConfig: {
          habitExpectation: {
            frequency: 'weekly',
            targetCount: 3,
            deliberatePractice: false,
            priority: 'low',
          },
        },
        referenceDate: '2026-07-12',
      })
    ).toBe(true)
  })
})

describe('resolveExpectationCompletionBadge', () => {
  it('does not show a Habit Day badge for weekly period satisfaction alone (RE)', () => {
    expect(
      resolveExpectationCompletionBadge(summaryWithExpectation({ habitName: 'Boot.dev' }), '2026-07-12', {
        expectation: {
          frequency: 'weekly',
          targetCount: 120,
          deliberatePractice: true,
          priority: 'high',
        },
      })
    ).toBeNull()
  })

  it('shows Logged Today when Habit Day RE is complete for a daily habit', () => {
    expect(
      resolveExpectationCompletionBadge(
        summaryWithExpectation({
          habitName: 'Aim Training',
          habitConsistency: {
            lastActiveDate: '2026-07-12',
          } as HabitPlatformSummary['habitConsistency'],
        }),
        '2026-07-12',
        {
          expectation: {
            frequency: 'daily',
            targetCount: 1,
            deliberatePractice: true,
            priority: 'high',
          },
        }
      )
    ).toBe('Logged Today')
  })
})
