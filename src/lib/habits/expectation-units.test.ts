import { describe, expect, it } from 'vitest'

import { resolveExpectationUnitPresentation } from '@/lib/habits/expectation-units'

describe('expectation-units', () => {
  it('formats learning weekly minutes', () => {
    const presentation = resolveExpectationUnitPresentation({
      habitName: 'Boot.dev',
      archetypeId: 'learning',
      archetypeConfig: {
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 120,
          deliberatePractice: true,
          priority: 'high',
        },
      },
    })

    expect(presentation.formattedTarget).toBe('120 minutes')
    expect(presentation.frequencyLabel).toBe('Weekly')
  })

  it('formats sleep daily hours', () => {
    const presentation = resolveExpectationUnitPresentation({
      habitName: 'Sleep',
      archetypeId: 'sleep',
      archetypeConfig: {
        habitExpectation: {
          frequency: 'daily',
          targetCount: 8,
          deliberatePractice: false,
          priority: 'maintenance',
        },
      },
    })

    expect(presentation.formattedTarget).toBe('8 hours')
  })

  it('formats learning weekly sessions below the minute threshold', () => {
    const presentation = resolveExpectationUnitPresentation({
      habitName: 'HabitSync Development',
      archetypeId: 'learning',
      archetypeConfig: {
        habitExpectation: {
          frequency: 'weekly',
          targetCount: 5,
          deliberatePractice: true,
          priority: 'high',
        },
      },
    })

    expect(presentation.formattedTarget).toBe('5 sessions')
    expect(presentation.unitKind).toBe('sessions')
  })
})
