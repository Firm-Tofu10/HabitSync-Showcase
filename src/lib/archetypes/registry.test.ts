import { describe, expect, it } from 'vitest'

import {
  ARCHETYPE_DISPLAY_ORDER,
  DEFAULT_ACTIVITY_ARCHETYPE_ID,
  getActivityArchetype,
  getActivityArchetypeOrDefault,
  getArchetypeSuggestedCategories,
  getArchetypeSuggestedMetrics,
  isActivityArchetypeId,
  listActivityArchetypes,
} from './registry'

describe('activity archetype registry', () => {
  it('registers all Phase 5.1 archetypes', () => {
    expect(ARCHETYPE_DISPLAY_ORDER).toEqual([
      'aim_training',
      'running',
      'weightlifting',
      'reading',
      'learning',
      'water_intake',
      'sleep',
      'custom',
    ])
    expect(listActivityArchetypes()).toHaveLength(8)
  })

  it('looks up archetype by id', () => {
    const aimTraining = getActivityArchetype('aim_training')
    expect(aimTraining.name).toBe('Aim Training')
    expect(aimTraining.supportedImportSources).toContain('kovaaks')
  })

  it('defaults unknown ids to aim training', () => {
    expect(getActivityArchetypeOrDefault(null).id).toBe(DEFAULT_ACTIVITY_ARCHETYPE_ID)
    expect(getActivityArchetypeOrDefault('invalid').id).toBe('aim_training')
  })

  it('validates archetype ids', () => {
    expect(isActivityArchetypeId('running')).toBe(true)
    expect(isActivityArchetypeId('nutrition')).toBe(false)
  })

  it('exposes suggested metrics and categories', () => {
    const metrics = getArchetypeSuggestedMetrics('aim_training')
    expect(metrics.map((metric) => metric.name)).toEqual([
      'Accuracy',
      'Score',
      'Kills',
      'Misses',
      'Targets',
    ])

    const categories = getArchetypeSuggestedCategories('aim_training')
    expect(categories.map((category) => category.id)).toEqual([
      'clicking',
      'tracking',
      'switching',
      'movement',
    ])
  })

  it('declares extension points on aim training', () => {
    const archetype = getActivityArchetype('aim_training')
    expect(archetype.extensionPoints.humanPerformanceModeling?.supported).toBe(true)
    expect(archetype.extensionPoints.voiceContextCapture?.supported).toBe(true)
  })

  it('exposes active learning metrics and categories', () => {
    const archetype = getActivityArchetype('learning')
    expect(archetype.status).toBe('active')
    expect(getArchetypeSuggestedMetrics('learning').map((m) => m.name)).toContain(
      'Study Time (minutes)'
    )
    expect(getArchetypeSuggestedCategories('learning').map((c) => c.id)).toContain('programming')
  })

  it('exposes active water intake metrics and categories', () => {
    const archetype = getActivityArchetype('water_intake')
    expect(archetype.status).toBe('active')
    expect(getArchetypeSuggestedMetrics('water_intake').map((metric) => metric.name)).toEqual([
      'Water Intake (oz)',
      'Daily Goal (oz)',
      'Goal Completion %',
      'Daily Streak',
    ])
    expect(getArchetypeSuggestedCategories('water_intake').map((category) => category.id)).toEqual([
      'hydration',
      'consistency',
    ])
  })
})
