/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  writeDeveloperActivityDay: vi.fn(),
  refreshAfterLogMutation: vi.fn(),
  logs: [] as Array<{
    logId: string
    date: string
    metadata: { completionOutcome: 'yes' | 'no' }
  }>,
}))

vi.mock('@/lib/supabase', () => ({
  supabase: {},
}))

vi.mock('@/contexts/HabitContext', () => ({
  useHabitContext: () => ({
    user: { id: 'user-1' },
    habit: { id: 'habit-1', name: 'Rock Climbing' },
    logs: mocks.logs,
    refreshAfterLogMutation: mocks.refreshAfterLogMutation,
  }),
}))

vi.mock('@/hooks/useLoggingPerformedDateDefaults', () => ({
  useLoggingPerformedDateDefaults: () => ({
    defaultPerformedDate: '2026-07-10',
    calendarTodayDateKey: '2026-07-10',
    presentationReferenceDate: '2026-07-10',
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

vi.mock('@/lib/aim-training/developer-activity', () => ({
  writeDeveloperActivityDay: mocks.writeDeveloperActivityDay,
}))

import { SimpleCheckoffForm } from './SimpleCheckoffForm'

describe('SimpleCheckoffForm', () => {
  beforeEach(() => {
    mocks.writeDeveloperActivityDay.mockReset()
    mocks.writeDeveloperActivityDay.mockResolvedValue(undefined)
    mocks.refreshAfterLogMutation.mockReset()
    mocks.refreshAfterLogMutation.mockResolvedValue(undefined)
    mocks.logs = []
  })

  afterEach(() => {
    cleanup()
  })

  it('shows climbing Outcome Logging prompt and records Yes neutrally', async () => {
    render(<SimpleCheckoffForm />)

    expect(screen.getByText('Did you climb today?')).toBeTruthy()
    expect(screen.queryByLabelText(/note/i)).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Yes' }))

    await waitFor(() => {
      expect(mocks.writeDeveloperActivityDay).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ completionOutcome: 'yes' })
      )
      expect(screen.getByText('Outcome recorded.')).toBeTruthy()
    })
  })

  it('records No with the same neutral persistence message', async () => {
    render(<SimpleCheckoffForm />)

    fireEvent.click(screen.getByRole('button', { name: 'Not Today' }))

    await waitFor(() => {
      expect(mocks.writeDeveloperActivityDay).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ completionOutcome: 'no' })
      )
      expect(screen.getByText('Outcome recorded.')).toBeTruthy()
    })
  })

  it('shows recorded Yes instead of Outcome Logging prompt when Habit Day is answered', () => {
    mocks.logs = [
      {
        logId: '1',
        date: '2026-07-10',
        metadata: { completionOutcome: 'yes' },
      },
    ]

    render(<SimpleCheckoffForm />)

    expect(screen.getByText('Completed Today')).toBeTruthy()
    expect(screen.getByText('You answered Yes for this Habit Day.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Not Today' })).toBeNull()
  })
})
