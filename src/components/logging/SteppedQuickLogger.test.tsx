/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { SteppedQuickLogger } from './SteppedQuickLogger'

const STEPS = [
  { value: 8 },
  { value: 16 },
  { value: 24 },
] as const

describe('SteppedQuickLogger', () => {
  afterEach(() => {
    cleanup()
  })

  it('commits immediately when a discrete step is tapped', async () => {
    const onSelect = vi.fn()

    render(
      <SteppedQuickLogger
        question="How much water did you drink?"
        steps={STEPS}
        unit="oz"
        defaultExpanded
        onSelect={onSelect}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '16' }))
    expect(onSelect).toHaveBeenCalledWith(16)
  })

  it('commits the snapped slider value on release', () => {
    const onSelect = vi.fn()

    render(
      <SteppedQuickLogger
        question="How much water did you drink?"
        steps={STEPS}
        unit="oz"
        defaultExpanded
        onSelect={onSelect}
      />
    )

    const slider = screen.getByLabelText('How much water did you drink?')
    fireEvent.change(slider, { target: { value: '2' } })
    fireEvent.mouseUp(slider)

    expect(onSelect).toHaveBeenCalledWith(24)
  })
})
