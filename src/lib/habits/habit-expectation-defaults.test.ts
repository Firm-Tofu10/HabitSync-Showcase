import { describe, expect, it } from 'vitest'

import {
  resolveDefaultHabitExpectationForName,
  resolveHabitExpectation,
} from './habit-expectation-defaults'

describe('habit-expectation-defaults', () => {
  it('maps Alpha portfolio habits to sprint defaults', () => {
    expect(resolveDefaultHabitExpectationForName('Boot.dev')).toEqual({
      frequency: 'weekly',
      targetCount: 120,
      deliberatePractice: true,
      priority: 'high',
    })

    expect(resolveDefaultHabitExpectationForName('SQL Practice')).toEqual({
      frequency: 'weekly',
      targetCount: 2,
      deliberatePractice: true,
      priority: 'medium',
    })

    expect(resolveDefaultHabitExpectationForName('Water')).toEqual({
      frequency: 'daily',
      targetCount: 1,
      deliberatePractice: false,
      priority: 'maintenance',
    })

    expect(resolveDefaultHabitExpectationForName('Gym')).toEqual({
      frequency: 'weekly',
      targetCount: 2,
      deliberatePractice: false,
      priority: 'medium',
    })

    expect(resolveDefaultHabitExpectationForName('Pack Lunch')).toEqual({
      frequency: 'workdays',
      targetCount: 5,
      deliberatePractice: false,
      priority: 'medium',
    })
  })

  it('resolves legacy habit names through portfolio specs', () => {
    expect(resolveDefaultHabitExpectationForName('SQL')).toEqual({
      frequency: 'weekly',
      targetCount: 2,
      deliberatePractice: true,
      priority: 'medium',
    })
  })

  it('prefers stored expectation over defaults', () => {
    const config = {
      habitExpectation: {
        frequency: 'weekly',
        targetCount: 5,
        deliberatePractice: false,
        priority: 'low',
      },
    }

    expect(resolveHabitExpectation(config, 'Boot.dev')).toEqual({
      frequency: 'weekly',
      targetCount: 5,
      deliberatePractice: false,
      priority: 'low',
    })
  })

  it('falls back to portfolio cadence when no defaults exist', () => {
    expect(
      resolveHabitExpectation(
        { portfolioCadence: { preset: 'workdays', daysPerWeek: 5 } },
        'Custom Habit'
      )
    ).toEqual({
      frequency: 'workdays',
      targetCount: 5,
      deliberatePractice: false,
      priority: 'medium',
    })
  })
})
