import { describe, expect, it } from 'vitest'

import { buildArchetypeConfiguration } from './configuration'
import {
  AIM_TRAINING_SEED_METRIC_NAMES,
  buildHabitInsertPayload,
  buildMetricSeedRows,
  configurationMatchesAimTrainingSeed,
  getAimTrainingDefaultMetricNames,
} from './habit-creation'

describe('habit creation defaults', () => {
  it('matches SQL aim training seed metric names', () => {
    expect(getAimTrainingDefaultMetricNames()).toEqual([...AIM_TRAINING_SEED_METRIC_NAMES])
  })

  it('builds aim training habit payload with archetype metadata', () => {
    const { habit, configuration } = buildHabitInsertPayload({
      name: 'Kovaaks',
      userId: 'user-1',
      archetypeId: 'aim_training',
    })

    expect(habit.name).toBe('Kovaaks')
    expect(habit.activity_archetype_id).toBe('aim_training')
    expect(habit.category).toBe('Aim Training')
    expect(configurationMatchesAimTrainingSeed(configuration)).toBe(true)
  })

  it('seeds metrics from configuration', () => {
    const configuration = buildArchetypeConfiguration('aim_training')
    const rows = buildMetricSeedRows('habit-123', configuration)

    expect(rows).toHaveLength(5)
    expect(rows.map((row) => row.name).sort()).toEqual(
      [...AIM_TRAINING_SEED_METRIC_NAMES].sort()
    )
    expect(rows.every((row) => row.habit_id === 'habit-123')).toBe(true)
  })

  it('allows custom metric subset', () => {
    const { configuration } = buildHabitInsertPayload({
      name: 'Light Aim',
      userId: 'user-1',
      archetypeId: 'aim_training',
      configOverrides: {
        metrics: [
          { name: 'Score', unit: 'points', direction: 'higher_better' },
          { name: 'Accuracy', unit: '%', direction: 'higher_better' },
        ],
      },
    })

    expect(configuration.metrics).toHaveLength(2)
    expect(configurationMatchesAimTrainingSeed(configuration)).toBe(false)
  })

  it('uses user category label when provided', () => {
    const { habit } = buildHabitInsertPayload({
      name: 'FPS',
      userId: 'user-1',
      archetypeId: 'aim_training',
      userCategoryLabel: 'Gaming',
    })

    expect(habit.category).toBe('Gaming')
  })
})
