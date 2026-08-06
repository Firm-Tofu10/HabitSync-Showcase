import { describe, expect, it } from 'vitest'

import {
  resolveDefaultStudyTopic,
  resolveLearningQuickSessionPresets,
} from './study-log-config'

describe('study-log-config quick presets', () => {
  it('returns Boot.dev duration presets', () => {
    expect(resolveLearningQuickSessionPresets('Boot.dev')).toEqual([
      { label: '30 min', durationMinutes: 30 },
      { label: '60 min', durationMinutes: 60 },
      { label: '90 min', durationMinutes: 90 },
    ])
  })

  it('defaults study topic to habit name', () => {
    expect(resolveDefaultStudyTopic('Boot.dev')).toBe('Boot.dev')
  })
})
