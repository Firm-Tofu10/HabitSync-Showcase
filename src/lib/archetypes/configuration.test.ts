import { describe, expect, it } from 'vitest'

import {
  buildArchetypeConfiguration,
  parseArchetypeConfiguration,
  resolveHabitArchetypeConfiguration,
} from './configuration'

describe('archetype configuration', () => {
  it('builds defaults from registry', () => {
    const config = buildArchetypeConfiguration('aim_training')

    expect(config.archetypeId).toBe('aim_training')
    expect(config.metrics).toHaveLength(5)
    expect(config.categories).toHaveLength(4)
    expect(config.coachingSettings.enabled).toBe(true)
    expect(config.coachingSettings.primaryMetricNames).toEqual(['Score', 'Accuracy'])
    expect(config.customizations.metricsModified).toBe(false)
  })

  it('tracks metric customization', () => {
    const config = buildArchetypeConfiguration('aim_training', {
      metrics: [
        { name: 'Score', unit: 'points', direction: 'higher_better', isPrimary: true },
      ],
    })

    expect(config.metrics).toHaveLength(1)
    expect(config.customizations.metricsModified).toBe(true)
  })

  it('parses persisted configuration', () => {
    const built = buildArchetypeConfiguration('running')
    const parsed = parseArchetypeConfiguration(built)

    expect(parsed?.archetypeId).toBe('running')
    expect(parsed?.metrics.length).toBeGreaterThan(0)
  })

  it('resolves legacy habits without archetype metadata', () => {
    const config = resolveHabitArchetypeConfiguration({})
    expect(config.archetypeId).toBe('aim_training')
    expect(config.metrics.map((metric) => metric.name)).toContain('Accuracy')
  })

  it('resolves persisted habit archetype metadata', () => {
    const stored = buildArchetypeConfiguration('water_intake')
    const config = resolveHabitArchetypeConfiguration({
      activity_archetype_id: 'water_intake',
      archetype_config: stored,
    })

    expect(config.archetypeId).toBe('water_intake')
    expect(config.metrics[0]?.name).toBe('Water Intake (oz)')
    expect(config.coachingSettings.enabled).toBe(true)
  })
})
