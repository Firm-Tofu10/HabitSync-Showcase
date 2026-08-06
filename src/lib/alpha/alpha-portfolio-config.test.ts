import { describe, expect, it } from 'vitest'

import {
  ALPHA_PORTFOLIO_GOALS,
  findAlphaPortfolioHabitSpecByName,
  listAlphaPortfolioHabitSpecs,
  resolveAlphaPortfolioArchetypeId,
} from './alpha-portfolio-config'
import { cadencePresetToDaysPerWeek } from './cadence'

describe('alpha portfolio config', () => {
  it('defines three goals and fourteen habits', () => {
    expect(ALPHA_PORTFOLIO_GOALS).toHaveLength(3)
    expect(listAlphaPortfolioHabitSpecs()).toHaveLength(14)
  })

  it('maps simple checkoff habits to the custom archetype', () => {
    expect(resolveAlphaPortfolioArchetypeId('simple_checkoff')).toBe('custom')
    expect(resolveAlphaPortfolioArchetypeId('learning')).toBe('learning')
  })

  it('resolves legacy habit names for migration', () => {
    expect(findAlphaPortfolioHabitSpecByName('Cybersecurity Development')?.name).toBe(
      'HabitSync Development'
    )
    expect(findAlphaPortfolioHabitSpecByName('Water')?.name).toBe('Water Intake')
  })

  it('maps cadence presets to days per week', () => {
    expect(cadencePresetToDaysPerWeek('daily')).toBe(7)
    expect(cadencePresetToDaysPerWeek('weekly')).toBe(1)
    expect(cadencePresetToDaysPerWeek('workdays')).toBe(5)
  })
})
