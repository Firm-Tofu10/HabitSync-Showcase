import { describe, expect, it } from 'vitest'

import { createInMemoryTrainingIntentStore } from './training-intent-store'

describe('training intent store', () => {
  it('defaults to IMPROVE', () => {
    const store = createInMemoryTrainingIntentStore()
    expect(store.getIntent('habit-1')).toBe('IMPROVE')
  })

  it('peekIntent is null until a selection is stored', () => {
    const store = createInMemoryTrainingIntentStore()
    expect(store.peekIntent('habit-1')).toBeNull()
    store.setIntent('habit-1', 'IMPROVE')
    expect(store.peekIntent('habit-1')).toBe('IMPROVE')
  })

  it('persists selected intent', () => {
    const store = createInMemoryTrainingIntentStore()
    store.setIntent('habit-1', 'WARMUP')
    expect(store.getIntent('habit-1')).toBe('WARMUP')
    expect(store.peekIntent('habit-1')).toBe('WARMUP')
  })
})
