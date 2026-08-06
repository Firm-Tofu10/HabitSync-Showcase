import { describe, expect, it } from 'vitest'

import {
  computeDaysRemainingInWeek,
  evaluateExpectationHealth,
} from '@/lib/health/expectation-health'
import { evaluateHabitHealth } from '@/lib/health/evaluate'
import { buildBehavioralSignals } from '@/lib/health/signals'
import { evaluateConsistency } from '@/lib/consistency'
import type { HealthEvaluationContext } from '@/lib/health/types'

describe('expectation-health', () => {
  it('marks weekly 3/3 sessions as satisfied', () => {
    const evaluation = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 3,
      },
      '2026-07-12',
      'custom'
    )

    expect(evaluation.state).toBe('satisfied')
    expect(evaluation.baselineScore).toBeGreaterThanOrEqual(70)
  })

  it('marks 2/3 mid-week as healthy progress', () => {
    const evaluation = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 2,
      },
      '2026-07-10',
      'custom'
    )

    expect(evaluation.state).toBe('healthy_progress')
  })

  it('marks 0/3 Monday as not due yet', () => {
    const evaluation = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 0,
      },
      '2026-07-06',
      'custom'
    )

    expect(evaluation.state).toBe('not_due_yet')
  })

  it('marks impossible weekly expectation on Sunday when target cannot be met', () => {
    expect(computeDaysRemainingInWeek('2026-07-12')).toBe(1)

    const evaluation = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 2,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 0,
      },
      '2026-07-12',
      'custom'
    )

    expect(evaluation.state).toBe('impossible')
  })

  it('raises low behavioral health when weekly expectation is exceeded', () => {
    const performedDateKeys = ['2026-07-10', '2026-07-11', '2026-07-12']
    const consistency = evaluateConsistency(
      {
        habitId: 'habit-1',
        archetypeId: 'custom',
        referenceDate: '2026-07-12',
        intendedFrequency: { daysPerWeek: 3 },
      },
      { performedDateKeys, activeDateKeys: performedDateKeys }
    )

    const signals = buildBehavioralSignals({
      performedDateKeys,
      referenceDate: '2026-07-12',
      habitCreatedAt: '2026-01-01',
      intendedFrequency: { daysPerWeek: 3 },
      consistency,
    })

    const context: HealthEvaluationContext = {
      habitId: 'habit-1',
      archetypeId: 'custom',
      referenceDate: '2026-07-12',
      habitCreatedAt: '2026-01-01',
      intendedFrequency: { daysPerWeek: 3 },
      expectationHealth: {
        expectation: {
          frequency: 'weekly',
          targetCount: 3,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 3,
      },
    }

    const result = evaluateHabitHealth(context, signals)
    expect(result.healthScore).toBeGreaterThanOrEqual(70)
    expect(['STABLE', 'THRIVING']).toContain(result.healthState)
    expect(result.engineVersion).toBe('health-v2')
  })

  it('marks a weekly minute expectation satisfied via the shared predicate, not percent rounding', () => {
    // Boot.dev-style weekly minute expectation: 120 min/week. 119 raw minutes
    // must NOT satisfy even though a rounded percent could read 100%.
    const notYetSatisfied = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 120,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 119,
        weeklyStudyMinutes: 119,
      },
      '2026-07-10',
      'learning'
    )
    expect(notYetSatisfied.state).not.toBe('satisfied')

    const satisfied = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 120,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 120,
        weeklyStudyMinutes: 120,
      },
      '2026-07-10',
      'learning'
    )
    expect(satisfied.state).toBe('satisfied')
  })

  it('protects completion group siblings with neutral baseline', () => {
    const evaluation = evaluateExpectationHealth(
      {
        expectation: {
          frequency: 'weekly',
          targetCount: 1,
          deliberatePractice: false,
          priority: 'medium',
        },
        progressCount: 0,
        completionGroupProtection: {
          groupName: 'Project Work',
          satisfiedByHabitName: 'HabitSync Development',
        },
      },
      '2026-07-12',
      'learning'
    )

    expect(evaluation.state).toBe('satisfied')
    expect(evaluation.baselineScore).toBeGreaterThanOrEqual(70)
    expect(evaluation.suppressLegacyAttention).toBe(true)
  })
})
