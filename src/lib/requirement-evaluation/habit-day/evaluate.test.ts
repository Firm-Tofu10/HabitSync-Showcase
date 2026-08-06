import { describe, expect, it } from 'vitest'

import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'

import {
  evaluateHabitDayRequirements,
  evaluateHabitDayRequirementsFromSummary,
} from './evaluate'
import { resolveHabitDayRequirementInventory } from './inventory'

const dailyExpectation: HabitExpectation = {
  frequency: 'daily',
  targetCount: 1,
  deliberatePractice: false,
  priority: 'medium',
}

const weeklyExpectation: HabitExpectation = {
  frequency: 'weekly',
  targetCount: 3,
  deliberatePractice: false,
  priority: 'low',
}

describe('resolveHabitDayRequirementInventory', () => {
  it('projects daily HabitExpectation to one Habit Day requirement', () => {
    const inventory = resolveHabitDayRequirementInventory(dailyExpectation)
    expect(inventory).toHaveLength(1)
    expect(inventory[0]?.temporalScope).toBe('habit_day')
    expect(inventory[0]?.kind).toBe('habit_day_success')
  })

  it('returns empty inventory for weekly HabitExpectation (not Habit Day–scoped)', () => {
    expect(resolveHabitDayRequirementInventory(weeklyExpectation)).toEqual([])
  })

  it('projects workdays HabitExpectation to one Habit Day success requirement', () => {
    const inventory = resolveHabitDayRequirementInventory({
      frequency: 'workdays',
      targetCount: 5,
      deliberatePractice: false,
      priority: 'medium',
    })
    expect(inventory).toHaveLength(1)
    expect(inventory[0]?.sourceFrequency).toBe('workdays')
    expect(inventory[0]?.temporalScope).toBe('habit_day')
  })
})

describe('evaluateHabitDayRequirements', () => {
  it('marks Habit Day complete when daily Consistency Streak window is satisfied', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'water',
      archetypeId: 'water_intake',
      referenceDate: '2026-07-12',
      expectation: dailyExpectation,
      evidence: {
        lastActiveDate: '2026-07-12',
        consistencyStreak: {
          frequency: 'daily',
          currentWindowSatisfied: true,
          currentWindowProgressCount: 1,
          targetCount: 1,
        },
      },
    })

    expect(result.habitDayComplete).toBe(true)
    expect(result.aggregateStatus).toBe('complete')
    expect(result.satisfied).toHaveLength(1)
    expect(result.completionReasonKey).toBe('all_habit_day_requirements_satisfied')
  })

  it('does not complete Habit Day when daily streak is unsatisfied despite activity (evidence ≠ success)', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'water',
      archetypeId: 'water_intake',
      referenceDate: '2026-07-12',
      expectation: dailyExpectation,
      evidence: {
        lastActiveDate: '2026-07-12',
        consistencyStreak: {
          frequency: 'daily',
          currentWindowSatisfied: false,
          currentWindowProgressCount: 0,
          targetCount: 1,
        },
      },
    })

    expect(result.habitDayComplete).toBe(false)
    expect(result.aggregateStatus).toBe('incomplete')
    expect(result.unsatisfied).toHaveLength(1)
    expect(result.unsatisfied[0]?.evidence.source).toBe('consistency_streak')
  })

  it('uses activity-date bridge when no daily Consistency Streak is present', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'aim',
      archetypeId: 'aim_training',
      referenceDate: '2026-07-12',
      expectation: dailyExpectation,
      evidence: {
        lastActiveDate: '2026-07-12',
      },
    })

    expect(result.habitDayComplete).toBe(true)
    expect(result.satisfied[0]?.evidence.source).toBe('activity_date')
  })

  it('treats Outcome Logging No as impossible — not Habit Day complete', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'on-time',
      archetypeId: 'custom',
      referenceDate: '2026-07-12',
      expectation: dailyExpectation,
      evidence: {
        lastActiveDate: '2026-07-11',
        checkoffDayOutcome: 'no',
      },
    })

    expect(result.habitDayComplete).toBe(false)
    expect(result.impossible).toHaveLength(1)
    expect(result.completionReasonKey).toBe('impossible_requirements_remain')
  })

  it('treats Outcome Logging Yes as Habit Day complete', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'on-time',
      archetypeId: 'custom',
      referenceDate: '2026-07-12',
      expectation: dailyExpectation,
      evidence: {
        checkoffDayOutcome: 'yes',
      },
    })

    expect(result.habitDayComplete).toBe(true)
    expect(result.satisfied[0]?.evidence.source).toBe('checkoff_outcome')
  })

  it('does not treat weekly period satisfaction as Habit Day complete (empty inventory → not_applicable)', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'podcasts',
      archetypeId: 'learning',
      referenceDate: '2026-07-12',
      expectation: weeklyExpectation,
      evidence: {
        lastActiveDate: '2026-07-10',
        consistencyStreak: {
          frequency: 'weekly',
          currentWindowSatisfied: true,
          currentWindowProgressCount: 3,
          targetCount: 3,
        },
      },
    })

    expect(result.requirements).toHaveLength(0)
    expect(result.habitDayComplete).toBe(false)
    expect(result.aggregateStatus).toBe('not_applicable')
    expect(result.completionReasonKey).toBe('no_habit_day_requirements')
  })

  it('does not invent Habit Day complete from activity alone when inventory is empty', () => {
    const result = evaluateHabitDayRequirements({
      habitId: 'boot',
      archetypeId: 'learning',
      referenceDate: '2026-07-12',
      expectation: {
        frequency: 'weekly',
        targetCount: 120,
        deliberatePractice: true,
        priority: 'high',
      },
      evidence: {
        lastActiveDate: '2026-07-12',
      },
    })

    expect(result.habitDayComplete).toBe(false)
    expect(result.aggregateStatus).toBe('not_applicable')
  })
})

describe('evaluateHabitDayRequirementsFromSummary', () => {
  it('reads evidence from HabitPlatformSummary', () => {
    const summary = makeSummary({
      habitId: 'water',
      habitName: 'Water Intake',
      habitConsistency: {
        lastActiveDate: '2026-07-12',
        consistencyStreak: {
          frequency: 'daily',
          targetCount: 1,
          currentStreak: 2,
          longestStreak: 4,
          currentWindowSatisfied: true,
          currentWindowProgressCount: 1,
          vacationWindowsExcluded: 0,
        },
      } as HabitPlatformSummary['habitConsistency'],
    })

    const result = evaluateHabitDayRequirementsFromSummary(summary, '2026-07-12', {
      expectation: dailyExpectation,
    })

    expect(result.habitDayComplete).toBe(true)
    expect(result.engineVersion).toBe('habit-day-requirement-evaluation-v1')
  })
})
