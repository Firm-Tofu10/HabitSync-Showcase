import { describe, expect, it } from 'vitest'

import type { CapacityEvent } from './capacity-event-types'
import {
  LOG_SESSION_CONTEXT_METADATA_KEY,
  mergeLogMetadataWithSessionContext,
  readSessionContextFromLogMetadata,
  resolveSessionContextForLog,
} from './session-context'

function makeVacationEvent(overrides: Partial<CapacityEvent> = {}): CapacityEvent {
  return {
    id: 'vacation-1',
    userId: 'user-1',
    type: 'vacation',
    title: 'Vacation',
    startDate: '2026-07-10',
    endDate: '2026-07-20',
    status: 'active',
    expectationStrategy: 'pause',
    affectedHabitIds: [],
    affectedGoalIds: [],
    activeHabitIds: ['boot-id', 'water-id'],
    optionalHabitIds: [],
    createdAt: '2026-07-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('resolveSessionContextForLog', () => {
  it('returns maintenance for active vacation habits on the performed date', () => {
    expect(
      resolveSessionContextForLog({
        habitId: 'boot-id',
        performedDateKey: '2026-07-12',
        events: [makeVacationEvent()],
      })
    ).toBe('maintenance')
  })

  it('returns undefined for paused habits during vacation', () => {
    expect(
      resolveSessionContextForLog({
        habitId: 'sql-id',
        performedDateKey: '2026-07-12',
        events: [makeVacationEvent()],
      })
    ).toBeUndefined()
  })

  it('returns undefined outside the vacation window', () => {
    expect(
      resolveSessionContextForLog({
        habitId: 'boot-id',
        performedDateKey: '2026-08-01',
        events: [makeVacationEvent()],
      })
    ).toBeUndefined()
  })
})

describe('mergeLogMetadataWithSessionContext', () => {
  it('adds sessionContext to metadata when provided', () => {
    expect(
      mergeLogMetadataWithSessionContext({ entryType: 'water_intake' }, 'maintenance')
    ).toEqual({
      entryType: 'water_intake',
      [LOG_SESSION_CONTEXT_METADATA_KEY]: 'maintenance',
    })
  })

  it('returns metadata unchanged when sessionContext is omitted', () => {
    const metadata = { entryType: 'learning_session', topic: 'Chapter 1' }
    expect(mergeLogMetadataWithSessionContext(metadata)).toBe(metadata)
  })
})

describe('readSessionContextFromLogMetadata', () => {
  it('reads valid session context values', () => {
    expect(
      readSessionContextFromLogMetadata({ sessionContext: 'maintenance' })
    ).toBe('maintenance')
  })

  it('returns undefined for invalid or missing values', () => {
    expect(readSessionContextFromLogMetadata(null)).toBeUndefined()
    expect(readSessionContextFromLogMetadata({ sessionContext: 'invalid' })).toBeUndefined()
  })
})
