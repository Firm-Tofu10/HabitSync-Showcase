import { describe, expect, it } from 'vitest'

import { makeSummary } from './goal-dashboard.test-helpers'
import { presentHabitHealthLabel } from './habit-health-presentation'

describe('habit health presentation for goals', () => {
  it('uses Habit Health bands — coaching never replaces Health', () => {
    const withCoaching = makeSummary({
      coaching: {
        ...makeSummary().coaching,
        stateLabel: 'On Track',
      },
      habitHealth: {
        ...makeSummary().habitHealth,
        healthState: 'STABLE',
      },
    })
    expect(presentHabitHealthLabel(withCoaching)).toBe('Healthy')
  })

  it('maps risk Health states to Needs Attention', () => {
    const summary = makeSummary({
      habitHealth: {
        ...makeSummary().habitHealth,
        healthState: 'AT_RISK',
      },
    })

    expect(presentHabitHealthLabel(summary)).toBe('Needs Attention')
  })
})
