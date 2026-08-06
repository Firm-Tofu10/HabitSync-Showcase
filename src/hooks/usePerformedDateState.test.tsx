/**
 * @vitest-environment jsdom
 */
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { usePerformedDateState } from './usePerformedDateState'

describe('usePerformedDateState', () => {
  it('syncs when defaultPerformedDate changes before user edit', () => {
    const { result, rerender } = renderHook(
      ({ defaultPerformedDate }) => usePerformedDateState(defaultPerformedDate),
      { initialProps: { defaultPerformedDate: '2026-07-10' } }
    )

    expect(result.current[0]).toBe('2026-07-10')

    rerender({ defaultPerformedDate: '2026-07-09' })
    expect(result.current[0]).toBe('2026-07-09')
  })

  it('does not overwrite after the user edits the field', () => {
    const { result, rerender } = renderHook(
      ({ defaultPerformedDate }) => usePerformedDateState(defaultPerformedDate),
      { initialProps: { defaultPerformedDate: '2026-07-10' } }
    )

    act(() => {
      result.current[1]('2026-07-08')
    })
    expect(result.current[0]).toBe('2026-07-08')

    rerender({ defaultPerformedDate: '2026-07-09' })
    expect(result.current[0]).toBe('2026-07-08')
  })
})
