import { describe, expect, it } from 'vitest'

import { presentExpectationHealthStateLabel } from './expectation-health-state-presentation'
import { PRESENTATION_TERMINOLOGY } from './terminology'

describe('presentExpectationHealthStateLabel', () => {
  it('maps ExpectationHealthState enums to Habit Day presentation labels', () => {
    expect(presentExpectationHealthStateLabel('satisfied')).toBe(
      PRESENTATION_TERMINOLOGY.completedToday
    )
    expect(presentExpectationHealthStateLabel('healthy_progress')).toBe('In Progress')
    expect(presentExpectationHealthStateLabel('not_due_yet')).toBe('Not Due')
    expect(presentExpectationHealthStateLabel('missed')).toBe('Missed')
    expect(presentExpectationHealthStateLabel('impossible')).toBe('Unavailable')
    expect(presentExpectationHealthStateLabel('unknown')).toBe('Unknown')
  })
})
