import { describe, expect, it } from 'vitest'

import type { UserTimeSettings } from '@/lib/logs'

import {
  assertCanonicalTemporalAliases,
  resolveCanonicalTemporalContext,
} from './canonical-temporal-context'

const DENVER_4AM: UserTimeSettings = {
  timezone: 'America/Denver',
  previousDayCutoffTime: '04:00',
}

describe('resolveCanonicalTemporalContext', () => {
  it('respects custom timezone and previous-day cutoff for Habit Day vs Calendar Day', () => {
    const beforeCutoff = new Date('2026-07-12T08:00:00.000Z') // 2 AM MDT
    const context = resolveCanonicalTemporalContext({
      timeSettings: DENVER_4AM,
      now: beforeCutoff,
    })

    expect(context.calendarTodayDateKey).toBe('2026-07-12')
    expect(context.habitDayDateKey).toBe('2026-07-11')
    expect(context.timeSettings).toEqual(DENVER_4AM)
  })

  it('keeps Habit Day aliases equal to habitDayDateKey', () => {
    const now = new Date('2026-07-12T08:00:00.000Z')
    const context = resolveCanonicalTemporalContext({
      timeSettings: DENVER_4AM,
      now,
    })

    expect(context.presentationReferenceDate).toBe(context.habitDayDateKey)
    expect(context.evaluationReferenceDate).toBe(context.habitDayDateKey)
    expect(context.capacityReferenceDate).toBe(context.habitDayDateKey)
    expect(() => assertCanonicalTemporalAliases(context)).not.toThrow()
  })

  it('uses calendar today as Habit Day after cutoff', () => {
    const afterCutoff = new Date('2026-07-12T12:00:00.000Z') // 6 AM MDT
    const context = resolveCanonicalTemporalContext({
      timeSettings: DENVER_4AM,
      now: afterCutoff,
    })

    expect(context.habitDayDateKey).toBe('2026-07-12')
    expect(context.calendarTodayDateKey).toBe('2026-07-12')
    expect(context.evaluationReferenceDate).toBe('2026-07-12')
  })

  it('records resolvedAt from the provided now', () => {
    const now = new Date('2026-07-12T08:00:00.000Z')
    const context = resolveCanonicalTemporalContext({
      timeSettings: DENVER_4AM,
      now,
    })
    expect(context.resolvedAt).toBe(now)
  })
})
