import { describe, expect, it } from 'vitest'

import { makeSummary } from '@/lib/goals/goal-dashboard.test-helpers'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

import {
  isHabitExpectationImpossible,
  resolveFocusPlanningGuidance,
  resolveFocusPlanningHeadline,
  resolveFocusPlanningPeriodLabel,
  resolveFocusPlanningSectionLabel,
} from './focus-planning-presentation'

describe('focus-planning-presentation', () => {
  it('detects impossible state from expectation evaluation only', () => {
    const impossible = makeSummary({
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'impossible',
          baselineScore: 0,
          progressCount: 0,
          targetCount: 2,
          remainingPossible: 1,
          progressLabel: '0 / 2 sessions',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: false,
          useWeeklyCadence: true,
        },
      },
    })

    expect(isHabitExpectationImpossible(impossible)).toBe(true)
    expect(
      isHabitExpectationImpossible(
        makeSummary({
          habitHealth: {
            ...makeSummary().habitHealth,
            expectationEvaluation: {
              state: 'missed',
              baselineScore: 0,
              progressCount: 0,
              targetCount: 2,
              remainingPossible: 0,
              progressLabel: '0 / 2 sessions',
              suppressDailyRecencyPenalty: true,
              suppressLegacyAttention: false,
              useWeeklyCadence: true,
            },
          },
        })
      )
    ).toBe(false)
  })

  it('uses weekly planning copy for weekly expectations', () => {
    const summary = makeSummary({
      habitHealth: {
        ...makeSummary().habitHealth,
        expectationEvaluation: {
          state: 'impossible',
          baselineScore: 0,
          progressCount: 0,
          targetCount: 2,
          remainingPossible: 1,
          progressLabel: '0 / 2 sessions',
          suppressDailyRecencyPenalty: true,
          suppressLegacyAttention: false,
          useWeeklyCadence: true,
        },
      },
    })

    expect(resolveFocusPlanningPeriodLabel(summary, { frequency: 'weekly', targetCount: 2, deliberatePractice: false, priority: 'medium' })).toBe(
      PRESENTATION_TERMINOLOGY.needsPlanningNextWeek
    )
    expect(resolveFocusPlanningHeadline(summary, { frequency: 'weekly', targetCount: 2, deliberatePractice: false, priority: 'medium' })).toContain('week')
    expect(resolveFocusPlanningGuidance(summary, { frequency: 'weekly', targetCount: 2, deliberatePractice: false, priority: 'medium' })).toContain('next week')
  })

  it('resolves a shared section label when all items share a period', () => {
    expect(
      resolveFocusPlanningSectionLabel([
        PRESENTATION_TERMINOLOGY.needsPlanningNextWeek,
        PRESENTATION_TERMINOLOGY.needsPlanningNextWeek,
      ])
    ).toBe(PRESENTATION_TERMINOLOGY.needsPlanningNextWeek)

    expect(
      resolveFocusPlanningSectionLabel([
        PRESENTATION_TERMINOLOGY.needsPlanningNextWeek,
        PRESENTATION_TERMINOLOGY.needsPlanningNextWorkPeriod,
      ])
    ).toBe(PRESENTATION_TERMINOLOGY.needsPlanningNextPeriod)
  })
})
