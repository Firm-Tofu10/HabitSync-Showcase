import { describe, expect, it } from 'vitest'

import { createInMemoryUserProfileStore } from './types'

describe('user profile time settings persistence', () => {
  it('persists timezone and previous-day cutoff across updates', () => {
    const store = createInMemoryUserProfileStore()

    store.updateProfile({
      timezone: 'America/Denver',
      previousDayCutoffTime: '02:30',
    })

    expect(store.getProfile()).toMatchObject({
      timezone: 'America/Denver',
      previousDayCutoffTime: '02:30',
    })
  })
})
