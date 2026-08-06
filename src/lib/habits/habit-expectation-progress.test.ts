import { describe, expect, it } from 'vitest'

import {
  computeExpectationProgressPercent,
  computeExpectationProgressPresentation,
  expectationToWeeklyStudyMinutes,
  isExpectationWindowSatisfied,
  resolveCanonicalWindowSatisfaction,
  resolveHabitWeeklyStudyGoalMinutes,
} from './habit-expectation-progress'
import type { HabitExpectation } from './habit-expectation'

describe('isExpectationWindowSatisfied', () => {
  it('is false below target, true at target, true above target (overachievement-safe)', () => {
    expect(isExpectationWindowSatisfied(1, 2)).toBe(false)
    expect(isExpectationWindowSatisfied(2, 2)).toBe(true)
    expect(isExpectationWindowSatisfied(5, 2)).toBe(true)
  })

  it('treats zero target as trivially satisfied', () => {
    expect(isExpectationWindowSatisfied(0, 0)).toBe(true)
  })
})

describe('resolveCanonicalWindowSatisfaction — Remaining Focus adoption (Consistency Contract § Remaining Focus)', () => {
  it('returns undefined when the engine has no canonical Streak for this habit', () => {
    expect(resolveCanonicalWindowSatisfaction({})).toBeUndefined()
  })

  it('daily windows are fully authoritative in both directions — no session-vs-day ambiguity', () => {
    expect(
      resolveCanonicalWindowSatisfaction({
        consistencyStreak: { frequency: 'daily', currentWindowSatisfied: true },
      })
    ).toBe(true)

    // Water example from the frozen Consistency Contract: logging some water
    // (evidence) short of the daily goal (success) must not read as satisfied.
    expect(
      resolveCanonicalWindowSatisfaction({
        consistencyStreak: { frequency: 'daily', currentWindowSatisfied: false },
      })
    ).toBe(false)
  })

  it('trusts a weekly/workdays "satisfied" outright — qualifying days can never exceed qualifying sessions', () => {
    expect(
      resolveCanonicalWindowSatisfaction({
        consistencyStreak: { frequency: 'weekly', currentWindowSatisfied: true },
      })
    ).toBe(true)
    expect(
      resolveCanonicalWindowSatisfaction({
        consistencyStreak: { frequency: 'workdays', currentWindowSatisfied: true },
      })
    ).toBe(true)
  })

  it('defers to the caller\'s legacy signal for weekly/workdays "not yet satisfied" — guards the session-vs-day undercount gap', () => {
    // e.g. three checkoff sessions logged on one calendar day toward a
    // 3-session weekly target: day-count is 1 (undercounts), session-count
    // is 3 (correctly satisfied) — the canonical Streak alone cannot tell
    // the difference, so it must not authoritatively say "not satisfied".
    expect(
      resolveCanonicalWindowSatisfaction({
        consistencyStreak: { frequency: 'weekly', currentWindowSatisfied: false },
      })
    ).toBeUndefined()
  })
})

describe('habit-expectation-progress', () => {
  it('maps weekly Boot.dev expectation to 120 weekly minutes', () => {
    expect(
      resolveHabitWeeklyStudyGoalMinutes({
        habitName: 'Boot.dev',
        archetypeConfig: {},
      })
    ).toBe(120)
  })

  it('prefers stored expectation over alpha defaults', () => {
    expect(
      resolveHabitWeeklyStudyGoalMinutes({
        habitName: 'Boot.dev',
        archetypeConfig: {
          habitExpectation: {
            frequency: 'weekly',
            targetCount: 90,
            deliberatePractice: true,
            priority: 'medium',
          },
        },
      })
    ).toBe(90)
  })

  it('computes unclamped progress percentages', () => {
    expect(computeExpectationProgressPercent(60, 120)).toBe(50)
    expect(computeExpectationProgressPercent(120, 120)).toBe(100)
    expect(computeExpectationProgressPercent(180, 120)).toBe(150)
    expect(computeExpectationProgressPercent(215, 120)).toBe(179)
  })

  it('presents ratio and percent labels from expectation target', () => {
    const presentation = computeExpectationProgressPresentation({
      actualMinutes: 215,
      weeklyTargetMinutes: 120,
    })

    expect(presentation.ratioLabel).toBe('215 / 120 min')
    expect(presentation.percentLabel).toBe('179%')
  })

  it('derives weekly minutes from daily and workday expectations', () => {
    const daily: HabitExpectation = {
      frequency: 'daily',
      targetCount: 20,
      deliberatePractice: false,
      priority: 'medium',
    }
    const workdays: HabitExpectation = {
      frequency: 'workdays',
      targetCount: 30,
      deliberatePractice: false,
      priority: 'medium',
    }

    expect(expectationToWeeklyStudyMinutes(daily)).toBe(140)
    expect(expectationToWeeklyStudyMinutes(workdays)).toBe(150)
  })
})
