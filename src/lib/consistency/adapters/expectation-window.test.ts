import { describe, expect, it } from 'vitest'

import type { HabitExpectation } from '@/lib/habits/habit-expectation'

import { resolveExpectationWindowSpec } from './expectation-window'

function makeExpectation(overrides: Partial<HabitExpectation> = {}): HabitExpectation {
  return {
    frequency: 'daily',
    targetCount: 1,
    deliberatePractice: false,
    priority: 'low',
    ...overrides,
  }
}

describe('resolveExpectationWindowSpec — adapter translation (Contract C1/C2)', () => {
  it('translates a daily expectation into a daily window with the same target', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'daily', targetCount: 1 }),
      'water_intake'
    )

    expect(spec).toEqual({ frequency: 'daily', targetCount: 1 })
  })

  it('translates a weekly expectation into a weekly window with the same target', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'weekly', targetCount: 3 }),
      'custom'
    )

    expect(spec).toEqual({ frequency: 'weekly', targetCount: 3 })
  })

  it('translates workdays into a weekly window — matches Health\'s own workdays semantics', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'workdays', targetCount: 5 }),
      'aim_training'
    )

    expect(spec).toEqual({ frequency: 'weekly', targetCount: 5 })
  })

  it('returns undefined for custom frequency — no engine support yet', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'custom', targetCount: 1 }),
      'custom'
    )

    expect(spec).toBeUndefined()
  })

  it('returns undefined for Learning weekly-minute expectations (duration, not day-count evidence)', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'weekly', targetCount: 120 }),
      'learning'
    )

    expect(spec).toBeUndefined()
  })

  it('still translates Learning weekly-session expectations below the minute threshold', () => {
    const spec = resolveExpectationWindowSpec(
      makeExpectation({ frequency: 'weekly', targetCount: 3 }),
      'learning'
    )

    expect(spec).toEqual({ frequency: 'weekly', targetCount: 3 })
  })

  it('is deterministic — identical inputs always produce identical output', () => {
    const expectation = makeExpectation({ frequency: 'weekly', targetCount: 4 })
    const first = resolveExpectationWindowSpec(expectation, 'custom')
    const second = resolveExpectationWindowSpec(expectation, 'custom')

    expect(first).toEqual(second)
  })
})
