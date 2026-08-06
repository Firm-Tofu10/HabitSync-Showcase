import { describe, expect, it } from 'vitest'

import {
  ALPHA_VACATION_EXPECTED_HABIT_NAMES,
  ALPHA_VACATION_OPTIONAL_HABIT_NAMES,
  ALPHA_VACATION_PAUSED_HABIT_NAMES,
  buildDefaultVacationActiveHabitIds,
  buildDefaultVacationOptionalHabitIds,
  buildVacationPresentationSelection,
  isAlphaVacationPausedHabitName,
  partitionVacationPresentationSelection,
  resolveVacationActiveHabitOptions,
} from './vacation-active-habits'

const alphaHabits = [
  { id: 'boot', name: 'Boot.dev' },
  { id: 'water', name: 'Water Intake' },
  { id: 'sleep', name: 'Sleep' },
  { id: 'reading', name: 'Reading / Audiobooks' },
  { id: 'podcasts', name: 'Podcasts' },
  { id: 'aim', name: 'Aim Training' },
  { id: 'habitsync', name: 'HabitSync Development' },
  { id: 'trader', name: 'TraderForge' },
  { id: 'keypass', name: 'KeyPass' },
  { id: 'sql', name: 'SQL Practice' },
  { id: 'climbing', name: 'Rock Climbing' },
  { id: 'inactive', name: 'Old Habit', is_active: false },
]

describe('vacation habit presentation defaults', () => {
  it('defaults Expected / Optional / Hidden by Alpha name', () => {
    const options = resolveVacationActiveHabitOptions(alphaHabits)
    const byName = Object.fromEntries(
      options.map((option) => [option.habitName, option.defaultChoice])
    )

    for (const name of ALPHA_VACATION_EXPECTED_HABIT_NAMES) {
      expect(byName[name]).toBe('expected')
    }
    for (const name of ALPHA_VACATION_OPTIONAL_HABIT_NAMES) {
      expect(byName[name]).toBe('optional')
    }
    for (const name of ALPHA_VACATION_PAUSED_HABIT_NAMES) {
      expect(byName[name]).toBe('hidden')
    }
  })

  it('builds default Expected and Optional id lists', () => {
    expect(buildDefaultVacationActiveHabitIds(alphaHabits).sort()).toEqual([
      'boot',
      'sleep',
      'water',
    ])
    expect(buildDefaultVacationOptionalHabitIds(alphaHabits).sort()).toEqual([
      'aim',
      'podcasts',
      'reading',
    ])
  })

  it('partitions selection into active vs optional without overlap', () => {
    const options = resolveVacationActiveHabitOptions(alphaHabits)
    const selection = buildVacationPresentationSelection(options)
    const { activeHabitIds, optionalHabitIds } = partitionVacationPresentationSelection(
      selection,
      options.map((option) => option.habitId)
    )

    expect(activeHabitIds.sort()).toEqual(['boot', 'sleep', 'water'])
    expect(optionalHabitIds.sort()).toEqual(['aim', 'podcasts', 'reading'])
    expect(activeHabitIds.some((id) => optionalHabitIds.includes(id))).toBe(false)
  })

  it('excludes inactive habits from vacation options', () => {
    const options = resolveVacationActiveHabitOptions(alphaHabits)
    expect(options.some((option) => option.habitId === 'inactive')).toBe(false)
  })

  it('identifies Alpha paused habit names', () => {
    expect(isAlphaVacationPausedHabitName('SQL Practice')).toBe(true)
    expect(isAlphaVacationPausedHabitName('Boot.dev')).toBe(false)
  })
})
