/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LEARNING_METRIC_NAMES } from '@/lib/learning/constants'

const mocks = vi.hoisted(() => ({
  writeStudySession: vi.fn(),
  refreshAfterLogMutation: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {},
}))

vi.mock('@/contexts/HabitContext', () => ({
  useHabitContext: () => ({
    user: { id: 'user-1' },
    habit: {
      id: 'habit-1',
      name: 'Boot.dev',
      archetype_config: { learningProgress: { recommendedUnit: 'Lessons' } },
    },
    metrics: [
      { id: 'metric-study', name: LEARNING_METRIC_NAMES.STUDY_TIME },
      { id: 'metric-lessons', name: LEARNING_METRIC_NAMES.LESSONS },
    ],
    refreshAfterLogMutation: mocks.refreshAfterLogMutation,
  }),
}))

vi.mock('@/hooks/useLoggingPerformedDateDefaults', () => ({
  useLoggingPerformedDateDefaults: () => ({
    defaultPerformedDate: '2026-07-10',
    calendarTodayDateKey: '2026-07-10',
    settings: { timezone: 'UTC' },
  }),
}))

vi.mock('@/hooks/usePerformedDateState', () => ({
  usePerformedDateState: (initial: string) => [initial, vi.fn()],
}))

vi.mock('@/hooks/useLogSessionContext', () => ({
  useLogSessionContext: () => ({
    resolveForLog: () => undefined,
    events: [],
  }),
}))

vi.mock('@/lib/learning', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/learning')>()
  return {
    ...actual,
    writeStudySession: mocks.writeStudySession,
  }
})

import { StudyLogForm } from './StudyLogForm'

describe('StudyLogForm duration selection', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mocks.writeStudySession.mockReset()
    mocks.writeStudySession.mockResolvedValue(undefined)
    mocks.refreshAfterLogMutation.mockReset()
    mocks.refreshAfterLogMutation.mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
  })

  it('logs with habit name when topic is empty', async () => {
    render(<StudyLogForm />)

    fireEvent.click(screen.getByRole('button', { name: 'Log study' }))

    await waitFor(() => {
      expect(mocks.writeStudySession).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ durationMinutes: 30, topic: 'Boot.dev' })
      )
    })
  })

  it('logs preset selection in one click', async () => {
    render(<StudyLogForm />)

    fireEvent.click(screen.getByRole('button', { name: '30 min' }))

    await waitFor(() => {
      expect(mocks.writeStudySession).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ durationMinutes: 30, topic: 'Boot.dev' })
      )
    })
  })

  it('defaults to 30 minutes and logs preset selection', async () => {
    render(<StudyLogForm />)

    const customInput = screen.getByLabelText('Custom (minutes)') as HTMLInputElement
    expect(customInput.value).toBe('30')
    expect(screen.getByRole('button', { name: '30' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.change(screen.getByLabelText('Topic (optional)'), { target: { value: 'Boot.dev Chapter 6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log study' }))

    await waitFor(() => {
      expect(mocks.writeStudySession).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ durationMinutes: 30 })
      )
    })
  })

  it('logs custom duration when numeric input does not match a preset', async () => {
    render(<StudyLogForm />)

    fireEvent.change(screen.getByLabelText('Custom (minutes)'), { target: { value: '45' } })
    fireEvent.change(screen.getByLabelText('Topic (optional)'), { target: { value: 'Algorithms review' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log study' }))

    await waitFor(() => {
      expect(mocks.writeStudySession).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ durationMinutes: 45 })
      )
    })
  })

  it('shows validation error for out-of-range custom duration', async () => {
    render(<StudyLogForm />)

    fireEvent.change(screen.getByLabelText('Custom (minutes)'), { target: { value: '500' } })
    fireEvent.change(screen.getByLabelText('Topic (optional)'), { target: { value: 'Long session' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log study' }))

    expect(await screen.findByText(/between 1 and 480 minutes/i)).toBeTruthy()
    expect(mocks.writeStudySession).not.toHaveBeenCalled()
  })

  it('shows and saves configured learning progress metadata', async () => {
    render(<StudyLogForm />)

    expect(screen.getByLabelText('Lessons Completed')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Topic (optional)'), { target: { value: 'Boot.dev Chapter 6' } })
    fireEvent.change(screen.getByLabelText('Lessons Completed'), { target: { value: '10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log study' }))

    await waitFor(() => {
      expect(mocks.writeStudySession).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          durationMinutes: 30,
          progressUnit: 'Lessons',
          progressAmount: 10,
        })
      )
    })
  })
})
