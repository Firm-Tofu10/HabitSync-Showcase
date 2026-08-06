import { describe, expect, it } from 'vitest'

import {
  getUnsupportedSectionRedirect,
  isHabitSectionVisible,
  listVisibleHabitSections,
  resolveHabitArchetypeId,
} from './archetype-route-policy'

const HABIT_ID = 'habit-test-1'

describe('resolveHabitArchetypeId', () => {
  it('defaults legacy habits without metadata to aim training', () => {
    expect(resolveHabitArchetypeId(null)).toBe('aim_training')
    expect(resolveHabitArchetypeId(undefined)).toBe('aim_training')
  })

  it('preserves persisted archetype ids', () => {
    expect(resolveHabitArchetypeId('water_intake')).toBe('water_intake')
    expect(resolveHabitArchetypeId('learning')).toBe('learning')
  })
})

describe('archetype route visibility', () => {
  it('aim training exposes all habit sections', () => {
    const sections = listVisibleHabitSections('aim_training')
    expect(sections).toEqual([
      'overview',
      'analytics',
      'history',
      'import',
      'settings',
    ])
  })

  it('water intake hides analytics and import', () => {
    expect(isHabitSectionVisible('water_intake', 'overview')).toBe(true)
    expect(isHabitSectionVisible('water_intake', 'history')).toBe(true)
    expect(isHabitSectionVisible('water_intake', 'settings')).toBe(true)
    expect(isHabitSectionVisible('water_intake', 'analytics')).toBe(false)
    expect(isHabitSectionVisible('water_intake', 'import')).toBe(false)
  })

  it('learning hides import and misleading analytics placeholder', () => {
    expect(isHabitSectionVisible('learning', 'analytics')).toBe(false)
    expect(isHabitSectionVisible('learning', 'import')).toBe(false)
  })

  it('preview archetypes only expose overview and settings', () => {
    for (const archetypeId of ['running', 'weightlifting', 'reading', 'custom'] as const) {
      expect(listVisibleHabitSections(archetypeId)).toEqual(['overview', 'settings'])
      expect(getUnsupportedSectionRedirect(archetypeId, 'analytics', HABIT_ID)).toBe(
        '/habit/habit-test-1/overview'
      )
    }
  })
})

describe('getUnsupportedSectionRedirect', () => {
  it('redirects blocked sections to overview', () => {
    expect(getUnsupportedSectionRedirect('water_intake', 'analytics', HABIT_ID)).toBe(
      '/habit/habit-test-1/overview'
    )
    expect(getUnsupportedSectionRedirect('water_intake', 'import', HABIT_ID)).toBe(
      '/habit/habit-test-1/overview'
    )
    expect(getUnsupportedSectionRedirect('learning', 'import', HABIT_ID)).toBe(
      '/habit/habit-test-1/overview'
    )
  })

  it('allows supported sections without redirect', () => {
    expect(getUnsupportedSectionRedirect('aim_training', 'analytics', HABIT_ID)).toBeNull()
    expect(getUnsupportedSectionRedirect('water_intake', 'history', HABIT_ID)).toBeNull()
  })

  it('redirects learning analytics placeholder to overview', () => {
    expect(getUnsupportedSectionRedirect('learning', 'analytics', HABIT_ID)).toBe(
      '/habit/habit-test-1/overview'
    )
  })
})
