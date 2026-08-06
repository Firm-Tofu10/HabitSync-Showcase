/**
 * @vitest-environment jsdom
 */
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  CanonicalTemporalProvider,
  useCanonicalTemporalContext,
} from '@/contexts/CanonicalTemporalContext'
import type { UserTimeSettings } from '@/lib/logs'

const DENVER_4AM: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

function Probe() {
  const temporal = useCanonicalTemporalContext()
  return (
    <div>
      <span data-testid="habit-day">{temporal.habitDayDateKey}</span>
      <span data-testid="calendar-day">{temporal.calendarTodayDateKey}</span>
      <span data-testid="presentation">{temporal.presentationReferenceDate}</span>
      <span data-testid="evaluation">{temporal.evaluationReferenceDate}</span>
      <span data-testid="capacity">{temporal.capacityReferenceDate}</span>
      <span data-testid="timezone">{temporal.timeSettings.timezone}</span>
      <span data-testid="cutoff">{temporal.timeSettings.previousDayCutoffTime}</span>
    </div>
  )
}

describe('CanonicalTemporalProvider', () => {
  it('exposes CTC with Time Settings respected and equal Habit Day aliases', () => {
    const beforeCutoff = new Date('2026-07-12T08:00:00.000Z') // 2 AM MDT

    render(
      <CanonicalTemporalProvider timeSettings={DENVER_4AM} now={beforeCutoff}>
        <Probe />
      </CanonicalTemporalProvider>
    )

    expect(screen.getByTestId('calendar-day').textContent).toBe('2026-07-12')
    expect(screen.getByTestId('habit-day').textContent).toBe('2026-07-11')
    expect(screen.getByTestId('presentation').textContent).toBe('2026-07-11')
    expect(screen.getByTestId('evaluation').textContent).toBe('2026-07-11')
    expect(screen.getByTestId('capacity').textContent).toBe('2026-07-11')
    expect(screen.getByTestId('timezone').textContent).toBe('America/Denver')
    expect(screen.getByTestId('cutoff').textContent).toBe('04:00')
  })

  it('fails loudly when consumer is used outside CanonicalTemporalProvider', () => {
    expect(() => render(<Probe />)).toThrow(
      /useCanonicalTemporalContext must be used within CanonicalTemporalProvider/
    )
  })
})
