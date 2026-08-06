import { describe, expect, it } from 'vitest'

import {
  getHabitNamePlaceholder,
  habitNameValidationMessage,
  isHabitNameValid,
  suggestHabitNameOnArchetypeChange,
} from './create-habit-ux'

describe('create habit UX helpers', () => {
  it('provides archetype-specific placeholders', () => {
    expect(getHabitNamePlaceholder('water_intake')).toBe('e.g. Daily Water')
    expect(getHabitNamePlaceholder('aim_training')).toBe('e.g. Kovaaks Practice')
  })

  it('auto-suggests name when empty or matching previous archetype default', () => {
    expect(
      suggestHabitNameOnArchetypeChange({
        currentName: '',
        previousArchetypeName: 'Aim Training',
        nextArchetypeName: 'Water Intake',
      })
    ).toBe('Water Intake')

    expect(
      suggestHabitNameOnArchetypeChange({
        currentName: 'Aim Training',
        previousArchetypeName: 'Aim Training',
        nextArchetypeName: 'Water Intake',
      })
    ).toBe('Water Intake')

    expect(
      suggestHabitNameOnArchetypeChange({
        currentName: 'My Custom Name',
        previousArchetypeName: 'Aim Training',
        nextArchetypeName: 'Water Intake',
      })
    ).toBe('My Custom Name')
  })

  it('validates habit names for submit gating', () => {
    expect(isHabitNameValid('')).toBe(false)
    expect(isHabitNameValid('  ')).toBe(false)
    expect(isHabitNameValid('Daily Water')).toBe(true)
    expect(habitNameValidationMessage('')).toContain('Enter a name')
    expect(habitNameValidationMessage('Valid')).toBeNull()
  })
})
