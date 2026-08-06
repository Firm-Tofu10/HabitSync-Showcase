import { describe, expect, it } from 'vitest'

import {
  formatLearningTopicCategory,
  getArchetypePresentation,
  getSnapshotEmptyMessage,
  getTrendEmptyMessage,
} from '@/lib/presentation/archetype-presentation'

describe('archetype-presentation', () => {
  it('returns learning-specific coaching copy', () => {
    const copy = getArchetypePresentation('learning')
    expect(copy.intentSelectorLabel).toBe('Study focus')
    expect(copy.coachingCardQuestion).toContain('study')
    expect(copy.focusFallback).toContain('study')
  })

  it('returns hydration-specific copy for water', () => {
    const copy = getArchetypePresentation('water_intake')
    expect(copy.intentSelectorLabel).toBe('Hydration focus')
    expect(copy.historyEmpty).toBe('Log your first glass of water.')
  })

  it('returns checkoff copy for custom archetypes', () => {
    expect(getArchetypePresentation('custom').intentSelectorLabel).toBe('Habit focus')
    expect(getArchetypePresentation('running').intentSelectorLabel).toBe('Training intent')
  })

  it('provides archetype-specific chart empty messages', () => {
    expect(getTrendEmptyMessage('learning')).toContain('study')
    expect(getTrendEmptyMessage('water_intake')).toContain('water')
    expect(getSnapshotEmptyMessage('aim_training')).toContain('performance')
  })

  it('formats learning topic category ids for display', () => {
    expect(formatLearningTopicCategory('web_development')).toBe('Web Development')
  })
})
