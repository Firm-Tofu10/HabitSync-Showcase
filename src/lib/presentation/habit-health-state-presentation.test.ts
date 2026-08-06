import { describe, expect, it } from 'vitest'

import { presentHabitHealthStateLabel } from './habit-health-state-presentation'

describe('presentHabitHealthStateLabel', () => {
  it('maps Health engine enums to canonical user labels', () => {
    expect(presentHabitHealthStateLabel('THRIVING')).toBe('Strong')
    expect(presentHabitHealthStateLabel('STABLE')).toBe('Healthy')
    expect(presentHabitHealthStateLabel('AT_RISK')).toBe('Needs Attention')
    expect(presentHabitHealthStateLabel('DECLINING')).toBe('Needs Attention')
    expect(presentHabitHealthStateLabel('CRITICAL')).toBe('Needs Attention')
  })
})
