import { describe, expect, it } from 'vitest'

import {
  formatLearningProgressFieldLabel,
  mergeHabitLearningProgressConfigIntoArchetypeConfig,
  parseLearningProgressAmount,
  readHabitLearningProgressConfigFromArchetypeConfig,
  resolveHabitRecommendedLearningProgressUnit,
} from './learning-progress'

describe('learning-progress', () => {
  it('stores recommended progress unit in archetype_config', () => {
    const merged = mergeHabitLearningProgressConfigIntoArchetypeConfig(
      { archetypeId: 'learning' },
      { recommendedUnit: 'Lessons' }
    )

    expect(readHabitLearningProgressConfigFromArchetypeConfig(merged)).toEqual({
      recommendedUnit: 'Lessons',
    })
  })

  it('formats logger field labels from the configured unit', () => {
    expect(formatLearningProgressFieldLabel('Modules')).toBe('Modules Completed')
  })

  it('parses optional positive progress amounts', () => {
    expect(parseLearningProgressAmount('10')).toBe(10)
    expect(parseLearningProgressAmount('')).toBeNull()
    expect(parseLearningProgressAmount(0)).toBeNull()
    expect(parseLearningProgressAmount(10000)).toBeNull()
  })

  it('resolves learning progress units for learning habits only', () => {
    expect(
      resolveHabitRecommendedLearningProgressUnit(
        'learning',
        { learningProgress: { recommendedUnit: 'Problems' } },
        'Lessons'
      )
    ).toBe('Problems')

    expect(resolveHabitRecommendedLearningProgressUnit('water_intake', {}, 'Lessons')).toBeNull()
  })
})
