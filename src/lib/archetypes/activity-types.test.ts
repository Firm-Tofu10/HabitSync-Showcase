import { describe, expect, it } from 'vitest'

import {
  listArchetypeActivityTypes,
  mergeHabitActivityTypeConfigIntoArchetypeConfig,
  readHabitActivityTypeConfigFromArchetypeConfig,
  resolveRecommendedActivityTypeId,
} from './activity-types'
import {
  resolveDefaultRecommendedActivityTypeForName,
  resolveHabitRecommendedActivityType,
} from './activity-type-defaults'

describe('activity-types', () => {
  it('lists learning archetype activity types', () => {
    const types = listArchetypeActivityTypes('learning')
    expect(types.map((type) => type.id)).toEqual([
      'coding',
      'documentation',
      'planning',
      'architecture',
      'research',
      'testing',
      'debugging',
      'refactoring',
    ])
  })

  it('stores recommended activity type in archetype_config', () => {
    const merged = mergeHabitActivityTypeConfigIntoArchetypeConfig(
      { archetypeId: 'learning' },
      { recommendedTypeId: 'architecture' }
    )

    expect(readHabitActivityTypeConfigFromArchetypeConfig(merged)).toEqual({
      recommendedTypeId: 'architecture',
    })
  })

  it('resolves recommended type from config with fallback', () => {
    expect(
      resolveRecommendedActivityTypeId(
        'learning',
        { habitActivityType: { recommendedTypeId: 'documentation' } },
        'coding'
      )
    ).toBe('documentation')

    expect(resolveRecommendedActivityTypeId('learning', {}, 'coding')).toBe('coding')
  })
})

describe('activity-type-defaults', () => {
  it('maps alpha learning habits to recommended activity types', () => {
    expect(resolveDefaultRecommendedActivityTypeForName('Boot.dev')).toBe('coding')
    expect(resolveDefaultRecommendedActivityTypeForName('HabitSync Development')).toBe(
      'architecture'
    )
    expect(resolveDefaultRecommendedActivityTypeForName('Cybersecurity Documentation')).toBe(
      'documentation'
    )
  })

  it('prefers stored config over defaults', () => {
    expect(
      resolveHabitRecommendedActivityType(
        'learning',
        { habitActivityType: { recommendedTypeId: 'research' } },
        'Boot.dev'
      )
    ).toBe('research')
  })
})
