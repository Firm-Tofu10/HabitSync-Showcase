import { describe, expect, it } from 'vitest'

import {
  filterHabitsActiveForDashboard,
  filterSummariesForActiveHabits,
  isHabitActiveForDashboard,
} from './habit-dashboard-eligibility'

describe('habit-dashboard-eligibility', () => {
  it('treats null and true is_active as active', () => {
    expect(isHabitActiveForDashboard({ is_active: true })).toBe(true)
    expect(isHabitActiveForDashboard({ is_active: null })).toBe(true)
  })

  it('treats false is_active as retired', () => {
    expect(isHabitActiveForDashboard({ is_active: false })).toBe(false)
  })

  it('filters habits and summaries for active dashboard surfaces', () => {
    const habits = [
      { id: 'active', is_active: true },
      { id: 'legacy', is_active: null },
      { id: 'retired', is_active: false },
    ] as const

    expect(filterHabitsActiveForDashboard(habits).map((habit) => habit.id)).toEqual([
      'active',
      'legacy',
    ])

    const summaries = [
      { habitId: 'active', score: 1 },
      { habitId: 'retired', score: 2 },
    ]

    expect(filterSummariesForActiveHabits(summaries, habits)).toEqual([{ habitId: 'active', score: 1 }])
  })
})
