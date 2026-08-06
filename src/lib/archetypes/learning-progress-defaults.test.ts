import { describe, expect, it } from 'vitest'

import { resolveDefaultRecommendedLearningProgressUnitForName } from './learning-progress-defaults'

describe('learning-progress-defaults', () => {
  it('maps alpha learning habits to recommended progress units', () => {
    expect(resolveDefaultRecommendedLearningProgressUnitForName('Boot.dev')).toBe('Lessons')
    expect(resolveDefaultRecommendedLearningProgressUnitForName('SQL Practice')).toBe('Modules')
  })

  it('leaves habits without meaningful progress units unset', () => {
    expect(resolveDefaultRecommendedLearningProgressUnitForName('TraderForge')).toBeNull()
    expect(resolveDefaultRecommendedLearningProgressUnitForName('HabitSync Development')).toBeNull()
    expect(resolveDefaultRecommendedLearningProgressUnitForName('KeyPass')).toBeNull()
  })
})
