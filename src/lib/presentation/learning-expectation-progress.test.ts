import { describe, expect, it } from 'vitest'

import { resolveExpectationUnitPresentation } from '@/lib/habits/expectation-units'
import { isWeeklyMinuteExpectation } from '@/lib/health/expectation-health'
import { presentLearningExpectationProgress } from '@/lib/presentation/learning-expectation-progress'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'

function weeklyExpectation(targetCount: number): HabitExpectation {
  return {
    frequency: 'weekly',
    targetCount,
    deliberatePractice: false,
    priority: 'medium',
  }
}

describe('Learning expectation presentation contract', () => {
  it('treats weekly targetCount 5 as sessions — Settings / Health / Overview agree', () => {
    const expectation = weeklyExpectation(5)
    const config = { habitExpectation: expectation }

    expect(isWeeklyMinuteExpectation(expectation, 'learning')).toBe(false)

    const units = resolveExpectationUnitPresentation({
      habitName: 'HabitSync Development',
      archetypeId: 'learning',
      archetypeConfig: config,
    })
    expect(units.unitKind).toBe('sessions')
    expect(units.formattedTarget).toBe('5 sessions')

    const overview = presentLearningExpectationProgress({
      habitName: 'HabitSync Development',
      archetypeConfig: config,
      weeklyStudyMinutes: 360,
      studyDaysThisWeek: 2,
      expectationEvaluation: {
        state: 'healthy_progress',
        baselineScore: 73,
        progressCount: 2,
        targetCount: 5,
        remainingPossible: 3,
        progressLabel: '2 / 5 sessions',
        suppressDailyRecencyPenalty: true,
        suppressLegacyAttention: true,
        useWeeklyCadence: true,
      },
    })

    expect(overview.weeklyGoalFormatted).toBe('5 sessions')
    expect(overview.progressActual).toBe(2)
    expect(overview.progressTarget).toBe(5)
    expect(overview.percent).toBe(40)
    expect(overview.heroSublabel).toContain('Weekly Goal: 5 sessions')
    expect(overview.heroSublabel).toContain('40% of weekly goal')
    expect(overview.heroSublabel).not.toContain('5 min')
  })

  it('treats weekly targetCount 120 as minutes — Settings / Health / Overview agree', () => {
    const expectation = weeklyExpectation(120)
    const config = { habitExpectation: expectation }

    expect(isWeeklyMinuteExpectation(expectation, 'learning')).toBe(true)

    const units = resolveExpectationUnitPresentation({
      habitName: 'Boot.dev',
      archetypeId: 'learning',
      archetypeConfig: config,
    })
    expect(units.unitKind).toBe('minutes')
    expect(units.formattedTarget).toBe('120 minutes')

    const overview = presentLearningExpectationProgress({
      habitName: 'Boot.dev',
      archetypeConfig: config,
      weeklyStudyMinutes: 60,
      studyDaysThisWeek: 2,
      expectationEvaluation: {
        state: 'healthy_progress',
        baselineScore: 73,
        progressCount: 60,
        targetCount: 120,
        remainingPossible: 3,
        progressLabel: '60 / 120 min',
        suppressDailyRecencyPenalty: true,
        suppressLegacyAttention: true,
        useWeeklyCadence: true,
      },
    })

    expect(overview.weeklyGoalFormatted).toBe('120 minutes')
    expect(overview.progressActual).toBe(60)
    expect(overview.progressTarget).toBe(120)
    expect(overview.percent).toBe(50)
  })

  it('threshold: 14 sessions, 15 minutes, 16 minutes', () => {
    expect(isWeeklyMinuteExpectation(weeklyExpectation(14), 'learning')).toBe(false)
    expect(isWeeklyMinuteExpectation(weeklyExpectation(15), 'learning')).toBe(true)
    expect(isWeeklyMinuteExpectation(weeklyExpectation(16), 'learning')).toBe(true)

    expect(
      resolveExpectationUnitPresentation({
        habitName: 'Study',
        archetypeId: 'learning',
        archetypeConfig: { habitExpectation: weeklyExpectation(14) },
      }).unitKind
    ).toBe('sessions')

    expect(
      resolveExpectationUnitPresentation({
        habitName: 'Study',
        archetypeId: 'learning',
        archetypeConfig: { habitExpectation: weeklyExpectation(15) },
      }).unitKind
    ).toBe('minutes')

    expect(
      resolveExpectationUnitPresentation({
        habitName: 'Study',
        archetypeId: 'learning',
        archetypeConfig: { habitExpectation: weeklyExpectation(16) },
      }).unitKind
    ).toBe('minutes')

    const sessionsFallback = presentLearningExpectationProgress({
      habitName: 'Study',
      archetypeConfig: { habitExpectation: weeklyExpectation(14) },
      weeklyStudyMinutes: 280,
      studyDaysThisWeek: 7,
    })
    expect(sessionsFallback.unitKind).toBe('sessions')
    expect(sessionsFallback.percent).toBe(50)

    const minutesFallback = presentLearningExpectationProgress({
      habitName: 'Study',
      archetypeConfig: { habitExpectation: weeklyExpectation(15) },
      weeklyStudyMinutes: 30,
      studyDaysThisWeek: 2,
    })
    expect(minutesFallback.unitKind).toBe('minutes')
    expect(minutesFallback.percent).toBe(200)
  })

  it('does not use duration as progress for session expectations when evaluation is absent', () => {
    const overview = presentLearningExpectationProgress({
      habitName: 'HabitSync Development',
      archetypeConfig: { habitExpectation: weeklyExpectation(5) },
      weeklyStudyMinutes: 360,
      studyDaysThisWeek: 2,
    })

    expect(overview.percent).toBe(40)
    expect(overview.progressActual).toBe(2)
    expect(overview.progressTarget).toBe(5)
  })
})
