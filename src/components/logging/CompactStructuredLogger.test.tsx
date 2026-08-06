/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CompactStructuredLogger } from './CompactStructuredLogger'
import type { CompactStructuredField } from './compact-structured-logger.types'

const FIELDS: readonly CompactStructuredField[] = [
  {
    id: 'duration',
    type: 'duration',
    label: 'Duration',
    options: [
      { value: '15', label: '15' },
      { value: '30', label: '30' },
      { value: '60', label: '60' },
    ],
    min: 1,
    max: 480,
  },
  {
    id: 'topic',
    type: 'text',
    label: 'Topic',
    placeholder: 'Chapter 6',
  },
]

const ADVANCED_FIELDS: readonly CompactStructuredField[] = [
  {
    id: 'notes',
    type: 'textarea',
    label: 'Notes',
  },
]

describe('CompactStructuredLogger', () => {
  afterEach(() => {
    cleanup()
  })

  it('updates choice and text fields then submits structured values', () => {
    const onChange = vi.fn()
    const onSubmit = vi.fn()

    render(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        values={{ duration: '15', topic: '' }}
        onChange={onChange}
        onSubmit={onSubmit}
        submitLabel="Log study session"
      />
    )

    fireEvent.click(screen.getByRole('button', { name: '30' }))
    expect(onChange).toHaveBeenCalledWith('duration', '30')

    fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Boot.dev Chapter 6' } })
    expect(onChange).toHaveBeenCalledWith('topic', 'Boot.dev Chapter 6')

    fireEvent.click(screen.getByRole('button', { name: 'Log study session' }))
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('syncs duration presets with the custom minutes input', () => {
    const onChange = vi.fn()

    const { rerender } = render(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        values={{ duration: '30', topic: '' }}
        onChange={onChange}
        onSubmit={vi.fn()}
      />
    )

    const customInput = screen.getByLabelText('Custom (minutes)') as HTMLInputElement
    expect(customInput.value).toBe('30')
    expect(screen.getByRole('button', { name: '30' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '15' }).getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: '60' }))
    expect(onChange).toHaveBeenCalledWith('duration', '60')

    rerender(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        values={{ duration: '60', topic: '' }}
        onChange={onChange}
        onSubmit={vi.fn()}
      />
    )

    const customInputAfterPreset = screen.getByLabelText('Custom (minutes)') as HTMLInputElement
    expect(customInputAfterPreset.value).toBe('60')
    expect(screen.getByRole('button', { name: '60' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('treats edited custom minutes as non-preset duration', () => {
    const onChange = vi.fn()

    const { rerender } = render(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        values={{ duration: '30', topic: '' }}
        onChange={onChange}
        onSubmit={vi.fn()}
      />
    )

    fireEvent.change(screen.getByLabelText('Custom (minutes)'), { target: { value: '45' } })
    expect(onChange).toHaveBeenCalledWith('duration', '45')

    rerender(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        values={{ duration: '45', topic: '' }}
        onChange={onChange}
        onSubmit={vi.fn()}
      />
    )

    const customInputAfterEdit = screen.getByLabelText('Custom (minutes)') as HTMLInputElement
    expect(customInputAfterEdit.value).toBe('45')
    expect(screen.getByRole('button', { name: '30' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: '60' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('reveals advanced fields behind progressive disclosure', () => {
    const onChange = vi.fn()

    render(
      <CompactStructuredLogger
        title="Study Session"
        fields={FIELDS}
        advancedFields={ADVANCED_FIELDS}
        values={{ duration: '15', topic: '', notes: '' }}
        onChange={onChange}
        onSubmit={vi.fn()}
        advancedLabel="More options"
      />
    )

    expect(screen.queryByLabelText('Notes')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'More options' }))
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Review loops' } })
    expect(onChange).toHaveBeenCalledWith('notes', 'Review loops')
  })
})
