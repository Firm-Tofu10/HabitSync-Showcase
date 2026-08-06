import { describe, expect, it } from 'vitest'

import { evaluateConsistency } from '@/lib/consistency'

import { evaluateAimTrainingHealth } from './adapters/aim'
import { evaluateHabitHealth } from './evaluate'
import { buildBehavioralSignals } from './signals'
import type { HealthEvaluationContext } from './types'

const BASE_CONTEXT: HealthEvaluationContext = {
  habitId: 'habit-1',
  archetypeId: 'aim_training',
  referenceDate: '2026-06-10',
  habitCreatedAt: '2026-01-01',
  intendedFrequency: { daysPerWeek: 5 },
}

function datesEndingOn(referenceDate: string, count: number, gap = 1): string[] {
  const dates: string[] = []
  let cursor = referenceDate
  for (let index = 0; index < count; index += 1) {
    dates.push(cursor)
    const date = new Date(`${cursor}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - gap)
    cursor = date.toISOString().slice(0, 10)
  }
  return dates.sort((a, b) => a.localeCompare(b))
}

function buildTestSignals(
  performedDateKeys: string[],
  referenceDate: string,
  habitCreatedAt = '2026-01-01'
) {
  const consistency = evaluateConsistency(
    {
      habitId: 'habit-1',
      archetypeId: 'aim_training',
      referenceDate,
      intendedFrequency: { daysPerWeek: 5 },
    },
    { performedDateKeys, activeDateKeys: performedDateKeys }
  )

  return buildBehavioralSignals({
    performedDateKeys,
    referenceDate,
    habitCreatedAt,
    intendedFrequency: { daysPerWeek: 5 },
    consistency,
  })
}

describe('evaluateHabitHealth', () => {
  it('is deterministic for identical inputs', () => {
    const signals = buildTestSignals(datesEndingOn('2026-06-10', 20), '2026-06-10')

    const first = evaluateHabitHealth(BASE_CONTEXT, signals)
    const second = evaluateHabitHealth(BASE_CONTEXT, signals)
    expect(first).toEqual(second)
  })

  it('steady rhythm produces STABLE or THRIVING health', () => {
    const signals = buildTestSignals(datesEndingOn('2026-06-10', 40, 1), '2026-06-10')

    const result = evaluateHabitHealth(BASE_CONTEXT, signals)
    expect(result.healthScore).toBeGreaterThanOrEqual(70)
    expect(['STABLE', 'THRIVING']).toContain(result.healthState)
    expect(result.engineVersion).toBe('health-v2')
  })

  it('single missed day does not collapse health to CRITICAL (P0 streak-break)', () => {
    const strongRhythm = datesEndingOn('2026-06-09', 35, 1)
    const signals = buildTestSignals(strongRhythm, '2026-06-10')

    const result = evaluateHabitHealth(
      { ...BASE_CONTEXT, referenceDate: '2026-06-10' },
      signals
    )

    expect(result.healthState).not.toBe('CRITICAL')
    expect(result.healthScore).toBeGreaterThanOrEqual(50)
  })

  it('extended dormancy produces DECLINING or CRITICAL', () => {
    const signals = buildTestSignals(['2026-05-01', '2026-05-03'], '2026-06-10')

    const result = evaluateHabitHealth(BASE_CONTEXT, signals)
    expect(result.healthScore).toBeLessThan(50)
    expect(['DECLINING', 'CRITICAL', 'AT_RISK']).toContain(result.healthState)
    expect(result.riskIndicators.some((r) => r.id === 'EXTENDED_GAP')).toBe(true)
  })

  it('emits explainable evidence with weights summing to 1', () => {
    const signals = buildTestSignals(datesEndingOn('2026-06-10', 15), '2026-06-10', '2026-06-01')

    const result = evaluateHabitHealth(BASE_CONTEXT, signals)
    const weightSum = result.evidence.components.reduce(
      (sum, component) => sum + component.weight,
      0
    )
    expect(weightSum).toBeCloseTo(1, 5)
    expect(result.evidence.components.length).toBe(5)
  })

  it('consumes Consistency outputs for attendance rates (no duplicate rate math)', () => {
    const performedDateKeys = datesEndingOn('2026-06-10', 12)
    const consistency = evaluateConsistency(
      {
        habitId: 'habit-1',
        archetypeId: 'aim_training',
        referenceDate: '2026-06-10',
        intendedFrequency: { daysPerWeek: 5 },
      },
      { performedDateKeys, activeDateKeys: performedDateKeys }
    )

    const signals = buildBehavioralSignals({
      performedDateKeys,
      referenceDate: '2026-06-10',
      habitCreatedAt: '2026-01-01',
      intendedFrequency: { daysPerWeek: 5 },
      consistency,
    })

    expect(signals.completionRate30d).toBe(consistency.attendanceRate30d)
    expect(signals.longTermConsistencyScore).toBe(consistency.longTermConsistencyScore)
  })

  it('does not import performance or coaching — adapter uses logs only', () => {
    const logs = datesEndingOn('2026-06-10', 12).map((date) => ({
      logId: `log-${date}`,
      date,
      performedAt: `${date}T12:00:00.000Z`,
      loggedAt: null,
      sessionTimestamp: null,
      scenarioId: null,
      scenarioName: 'Test',
      source: 'manual',
      isImported: false,
      accuracy: 99,
      score: 99999,
      kills: null,
      misses: null,
    }))

    const result = evaluateAimTrainingHealth({
      habitId: 'habit-1',
      logs,
      habitCreatedAt: '2026-01-01',
      referenceDate: '2026-06-10',
    })

    expect(result.healthScore).toBeGreaterThan(0)
    expect(result.engineVersion).toBe('health-v2')
  })
})
