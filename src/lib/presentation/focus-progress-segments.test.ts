import { describe, expect, it } from 'vitest'

import {
  buildFocusProgressSegmentSequence,
  formatFocusProgressSegmentsLabel,
  formatFocusProgressSegmentsSummary,
  presentFocusProgressSegments,
} from './focus-progress-segments'

describe('presentFocusProgressSegments', () => {
  it('matches Outcome Logging contract: Yes + No + unanswered = total', () => {
    // Mirrors focus-engine Outcome Logging test: 1 Yes, 1 No, 1 unanswered → 1/3
    const segments = presentFocusProgressSegments({
      progress: { completed: 1, total: 3, percent: 33 },
      remainingCount: 1,
    })

    expect(segments).toEqual({
      completed: 1,
      completedViaShared: 0,
      resolvedNo: 1,
      remaining: 1,
      total: 3,
      percent: 33,
    })
    expect(buildFocusProgressSegmentSequence(segments)).toEqual([
      'completed',
      'resolved_no',
      'remaining',
    ])
  })

  it('explains 5/10 with 4 remaining after a No', () => {
    const segments = presentFocusProgressSegments({
      progress: { completed: 5, total: 10, percent: 50 },
      remainingCount: 4,
    })

    expect(segments.resolvedNo).toBe(1)
    expect(
      segments.completed + segments.completedViaShared + segments.resolvedNo + segments.remaining
    ).toBe(10)
    expect(formatFocusProgressSegmentsLabel(segments)).toBe(
      '5 completed, 1 not today, 4 remaining'
    )
  })

  it('splits shared alternative fulfillment from direct completions without shrinking total', () => {
    const segments = presentFocusProgressSegments({
      progress: { completed: 5, total: 10, percent: 50 },
      remainingCount: 4,
      completedViaSharedCount: 1,
    })

    expect(segments.completed).toBe(4)
    expect(segments.completedViaShared).toBe(1)
    expect(segments.resolvedNo).toBe(1)
    expect(segments.remaining).toBe(4)
    expect(segments.completed + segments.completedViaShared).toBe(5)
    expect(buildFocusProgressSegmentSequence(segments)).toEqual([
      'completed',
      'completed',
      'completed',
      'completed',
      'completed_via_shared',
      'resolved_no',
      'remaining',
      'remaining',
      'remaining',
      'remaining',
    ])
    expect(formatFocusProgressSegmentsSummary(segments)).toBe('4 ✓ · 1 via · 1 ✕ · 4 remaining')
    expect(formatFocusProgressSegmentsLabel(segments)).toBe(
      '4 completed, 1 via shared activity, 1 not today, 4 remaining'
    )
  })

  it('clamps when remaining count exceeds unfinished obligations', () => {
    const segments = presentFocusProgressSegments({
      progress: { completed: 2, total: 5, percent: 40 },
      remainingCount: 99,
    })

    expect(segments.remaining).toBe(3)
    expect(segments.resolvedNo).toBe(0)
  })

  it('formats a compact summary that cannot collapse into one word', () => {
    const segments = presentFocusProgressSegments({
      progress: { completed: 5, total: 10, percent: 50 },
      remainingCount: 4,
    })

    expect(formatFocusProgressSegmentsSummary(segments)).toBe('5 ✓ · 1 ✕ · 4 remaining')
  })
})
