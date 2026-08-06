import { describe, expect, it } from 'vitest'

import type { CapacityContext, CapacityEvent } from '@/lib/capacity'
import {
  formatTodaysFocusHeaderDate,
  presentTodaysContextCapacity,
  presentTodaysContextVacation,
} from '@/lib/presentation/todays-context'

function event(partial: Partial<CapacityEvent> & Pick<CapacityEvent, 'id' | 'type'>): CapacityEvent {
  return {
    userId: 'user-1',
    title: partial.title ?? 'Event',
    startDate: '2026-07-28',
    endDate: '2026-07-30',
    status: 'active',
    expectationStrategy: 'pause',
    affectedHabitIds: [],
    affectedGoalIds: [],
    activeHabitIds: [],
    optionalHabitIds: [],
    createdAt: '2026-07-01T00:00:00.000Z',
    ...partial,
  }
}

function context(events: CapacityEvent[]): CapacityContext {
  return {
    referenceDate: '2026-07-28',
    events,
    habitGoalMap: {},
  }
}

describe('todays-context presentation', () => {
  it('formats Focus header date as weekday + long month', () => {
    expect(formatTodaysFocusHeaderDate('2026-07-28')).toBe('Tuesday, July 28')
  })

  it('presents Normal capacity and Vacation Off when no active events', () => {
    const empty = context([])
    expect(presentTodaysContextCapacity(empty)).toBe('Normal')
    expect(presentTodaysContextVacation(empty)).toEqual({ active: false, label: 'Off' })
  })

  it('keeps capacity Normal while vacation is On', () => {
    const vacation = context([event({ id: 'v1', type: 'vacation' })])
    expect(presentTodaysContextCapacity(vacation)).toBe('Normal')
    expect(presentTodaysContextVacation(vacation)).toEqual({ active: true, label: 'On' })
  })

  it('labels non-vacation capacity events without inventing new capacity math', () => {
    const busy = context([event({ id: 'b1', type: 'busy_period', title: 'Crunch' })])
    expect(presentTodaysContextCapacity(busy)).toBe('Busy Period')
    expect(presentTodaysContextVacation(busy).active).toBe(false)
  })
})
