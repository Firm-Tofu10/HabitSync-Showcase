import { describe, expect, it } from 'vitest'

import {
  CHECKOFF_OUTCOME_COPY,
  formatCheckoffTimelineOutcome,
  resolveCheckoffOutcomeQuestion,
} from './checkoff-outcome-presentation'

describe('checkoff-outcome-presentation', () => {
  it('resolves habit-specific Outcome Logging questions', () => {
    expect(resolveCheckoffOutcomeQuestion('Rock Climbing')).toBe('Did you climb today?')
    expect(resolveCheckoffOutcomeQuestion('Pack Lunch')).toBe('Did you pack lunch today?')
    expect(resolveCheckoffOutcomeQuestion('Reading / Audiobooks')).toBe(
      CHECKOFF_OUTCOME_COPY.defaultQuestion
    )
  })

  it('formats timeline outcomes as factual Yes / No evidence', () => {
    expect(formatCheckoffTimelineOutcome('yes')).toBe('✅ Yes')
    expect(formatCheckoffTimelineOutcome('no')).toBe('❌ Not Today')
  })
})
