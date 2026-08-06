import { describe, expect, it } from 'vitest'

import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import { buildArchetypeConfiguration } from '@/lib/archetypes/configuration'
import { SLEEP_METRIC_NAMES } from '@/lib/sleep/constants'

describe('bootstrapAlphaSleepWeek week window', () => {
  it('covers Monday through reference date for Sunday Jul 12 2026', () => {
    const { weekStart, weekEnd } = getCalendarWeekRange('2026-07-12')
    expect(weekStart).toBe('2026-07-06')
    expect(weekEnd).toBe('2026-07-12')
  })
})

describe('ensureSleepHabitReadyForBootstrap prerequisites', () => {
  it('requires sleep duration metric names from the sleep archetype', () => {
    const configuration = buildArchetypeConfiguration('sleep')
    const metricNames = configuration.metrics.map((metric) => metric.name)
    expect(metricNames).toContain(SLEEP_METRIC_NAMES.DURATION)
    expect(metricNames).toContain(SLEEP_METRIC_NAMES.GOAL)
  })
})
