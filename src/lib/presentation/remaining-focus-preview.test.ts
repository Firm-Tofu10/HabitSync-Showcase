import { describe, expect, it } from 'vitest'

import {
  formatRemainingFocusExpandLabel,
  formatRemainingFocusPreviewSummary,
} from './remaining-focus-preview'

describe('remaining-focus-preview', () => {
  it('hides summary when remaining fits the preview window', () => {
    expect(
      formatRemainingFocusPreviewSummary({
        previewCount: 4,
        totalRemainingCount: 4,
      })
    ).toBeNull()
  })

  it('explains partial Remaining Focus preview', () => {
    expect(
      formatRemainingFocusPreviewSummary({
        previewCount: 5,
        totalRemainingCount: 8,
      })
    ).toBe('Showing 5 of 8 remaining habits.')
  })

  it('labels expand and collapse controls', () => {
    expect(
      formatRemainingFocusExpandLabel({
        expanded: false,
        totalRemainingCount: 8,
      })
    ).toBe('View all (8)')

    expect(
      formatRemainingFocusExpandLabel({
        expanded: true,
        totalRemainingCount: 8,
      })
    ).toBe('Show top priorities')
  })
})
