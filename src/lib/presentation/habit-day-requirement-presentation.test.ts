import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'

import {
  hasHabitDayRequirementsComplete,
  resolveHabitDayRequirementEvaluation,
} from './habit-day-requirement-presentation'

describe('habit-day-requirement-presentation', () => {
  it('consumes Habit Day RE for daily completion without recreating heuristics', () => {
    const summary = makeSummary({
      habitName: 'Aim Training',
      habitConsistency: {
        lastActiveDate: '2026-07-12',
      } as HabitPlatformSummary['habitConsistency'],
    })

    const evaluation = resolveHabitDayRequirementEvaluation(summary, '2026-07-12', {
      expectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: true,
        priority: 'high',
      },
    })

    expect(evaluation.habitDayComplete).toBe(true)
    expect(hasHabitDayRequirementsComplete(summary, '2026-07-12', {
      expectation: {
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: true,
        priority: 'high',
      },
    })).toBe(true)
  })

  it('does not mark weekly-only habits Habit Day complete from period satisfaction', () => {
    const summary = makeSummary({
      habitName: 'Boot.dev',
      habitConsistency: {
        lastActiveDate: '2026-07-10',
        consistencyStreak: {
          frequency: 'weekly',
          targetCount: 120,
          currentStreak: 1,
          longestStreak: 2,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 120,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'satisfied',
          baselineScore: 78,
          progressCount: 120,
          targetCount: 120,
          remainingPossible: 0,
          progressLabel: '120 / 120 min',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: true,
          useWeeklyCadence: true,
        },
      },
    })

    expect(
      hasHabitDayRequirementsComplete(summary, '2026-07-12', {
        expectation: {
          frequency: 'weekly',
          targetCount: 120,
          deliberatePractice: true,
          priority: 'high',
        },
      })
    ).toBe(false)
  })
})
