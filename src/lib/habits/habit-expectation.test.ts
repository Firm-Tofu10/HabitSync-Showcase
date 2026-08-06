import { describe, expect, it } from 'vitest'

import {
  defaultTargetCountForFrequency,
  expectationFrequencyToCadencePreset,
  mergeHabitExpectationIntoConfig,
  normalizeHabitExpectationDraft,
  parseHabitExpectation,
  readHabitExpectationFromConfig,
} from './habit-expectation'

describe('habit-expectation', () => {
  it('parses valid expectation payloads', () => {
    expect(
      parseHabitExpectation({
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: true,
        priority: 'high',
      })
    ).toEqual({
      frequency: 'weekly',
      targetCount: 2,
      deliberatePractice: true,
      priority: 'high',
    })
  })

  it('rejects invalid expectation payloads', () => {
    expect(parseHabitExpectation(null)).toBeNull()
    expect(parseHabitExpectation({ frequency: 'monthly' })).toBeNull()
    expect(
      parseHabitExpectation({
        frequency: 'daily',
        targetCount: 0,
        deliberatePractice: false,
        priority: 'medium',
      })
    ).toBeNull()
  })

  it('reads expectation from archetype_config', () => {
    const config = {
      archetypeId: 'learning',
      habitExpectation: {
        frequency: 'workdays',
        targetCount: 5,
        deliberatePractice: false,
        priority: 'maintenance',
      },
    }

    expect(readHabitExpectationFromConfig(config)).toEqual({
      frequency: 'workdays',
      targetCount: 5,
      deliberatePractice: false,
      priority: 'maintenance',
    })
  })

  it('merges expectation and syncs portfolioCadence', () => {
    const merged = mergeHabitExpectationIntoConfig(
      { archetypeId: 'learning', coachingSettings: { foo: 'bar' } },
      {
        frequency: 'weekly',
        targetCount: 2,
        deliberatePractice: true,
        priority: 'medium',
      }
    )

    expect(merged.habitExpectation).toEqual({
      frequency: 'weekly',
      targetCount: 2,
      deliberatePractice: true,
      priority: 'medium',
    })
    expect(merged.portfolioCadence).toEqual({ preset: 'weekly', daysPerWeek: 1 })
    expect(merged.coachingSettings).toEqual({ foo: 'bar' })
  })

  it('does not overwrite portfolioCadence for custom frequency', () => {
    const merged = mergeHabitExpectationIntoConfig(
      { portfolioCadence: { preset: 'daily', daysPerWeek: 7 } },
      {
        frequency: 'custom',
        targetCount: 3,
        deliberatePractice: false,
        priority: 'low',
      }
    )

    expect(merged.portfolioCadence).toEqual({ preset: 'daily', daysPerWeek: 7 })
  })

  it('maps frequencies to cadence presets', () => {
    expect(expectationFrequencyToCadencePreset('daily')).toBe('daily')
    expect(expectationFrequencyToCadencePreset('workdays')).toBe('workdays')
    expect(expectationFrequencyToCadencePreset('custom')).toBeNull()
  })

  it('provides default target counts by frequency', () => {
    expect(defaultTargetCountForFrequency('daily')).toBe(1)
    expect(defaultTargetCountForFrequency('weekly')).toBe(1)
    expect(defaultTargetCountForFrequency('workdays')).toBe(5)
  })

  it('validates draft expectations', () => {
    expect(
      normalizeHabitExpectationDraft({
        frequency: 'daily',
        targetCount: 1,
        deliberatePractice: true,
        priority: 'high',
      })
    ).toEqual({
      frequency: 'daily',
      targetCount: 1,
      deliberatePractice: true,
      priority: 'high',
    })

    expect(
      normalizeHabitExpectationDraft({
        frequency: 'custom',
        targetCount: 1,
        deliberatePractice: false,
        priority: 'medium',
      })
    ).toEqual({ error: 'Custom schedules are not available yet.' })
  })
})
