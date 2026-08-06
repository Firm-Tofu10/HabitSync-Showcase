import { describe, expect, it } from 'vitest'

import { evaluateHabitHealth } from './evaluate'
import {
  createInMemoryHabitHealthScoreStore,
  evaluateWithHealthScorePersistence,
} from './health-score-store'
import { buildBehavioralSignals } from './signals'
import { evaluateConsistency } from '@/lib/consistency'
import { HEALTH_DAILY_DELTA_CAP, NEW_HABIT_GRACE_DAYS } from './types'

const HABIT_ID = 'habit-health-persist'
const CREATED = '2026-01-01'

function signalsFor(
  referenceDate: string,
  performedDateKeys: string[],
  habitCreatedAt = CREATED
) {
  const consistency = evaluateConsistency(
    {
      habitId: HABIT_ID,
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

function datesEndingOn(referenceDate: string, count: number): string[] {
  const dates: string[] = []
  let cursor = referenceDate
  for (let index = 0; index < count; index += 1) {
    dates.push(cursor)
    const date = new Date(`${cursor}T12:00:00Z`)
    date.setUTCDate(date.getUTCDate() - 1)
    cursor = date.toISOString().slice(0, 10)
  }
  return dates.sort((a, b) => a.localeCompare(b))
}

describe('habit health score store', () => {
  it('first evaluation has no previous score', () => {
    const store = createInMemoryHabitHealthScoreStore()
    expect(store.peekPreviousHealthScore(HABIT_ID, '2026-06-10')).toBeNull()

    const result = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', datesEndingOn('2026-06-10', 20))
        ),
      store
    )

    expect(result.previousHealthScore).toBeNull()
    expect(result.evidence.inputsSummary.previousHealthScore).toBeNull()
    expect(result.healthScore).toBeGreaterThan(0)
    expect(store.peekRecord?.(HABIT_ID)?.healthScore).toBe(result.healthScore)
    expect(store.peekRecord?.(HABIT_ID)?.referenceDate).toBe('2026-06-10')
  })

  it('repeated evaluations on the same day keep prior-day previous and update current score', () => {
    const store = createInMemoryHabitHealthScoreStore()
    const day1 = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', datesEndingOn('2026-06-10', 20))
        ),
      store
    )

    const day1Again = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', datesEndingOn('2026-06-10', 20))
        ),
      store
    )

    expect(day1Again.previousHealthScore).toBeNull()
    expect(day1Again.healthScore).toBe(day1.healthScore)
    expect(store.peekRecord?.(HABIT_ID)?.priorHealthScore).toBeNull()
  })

  it('next day uses prior score as previousHealthScore (increase capped)', () => {
    const store = createInMemoryHabitHealthScoreStore()
    // Seed an artificially low prior day score.
    store.persistHealthScore(HABIT_ID, '2026-06-09', 40)

    const result = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', datesEndingOn('2026-06-10', 40))
        ),
      store
    )

    expect(result.previousHealthScore).toBe(40)
    // Strong rhythm would otherwise land well above 40 + cap.
    expect(result.healthScore).toBe(40 + HEALTH_DAILY_DELTA_CAP)
    expect(store.peekRecord?.(HABIT_ID)?.priorHealthScore).toBe(40)
    expect(store.peekRecord?.(HABIT_ID)?.referenceDate).toBe('2026-06-10')
  })

  it('score decreases are rate-limited against previous day', () => {
    const store = createInMemoryHabitHealthScoreStore()
    store.persistHealthScore(HABIT_ID, '2026-06-09', 90)

    const result = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', ['2026-05-01', '2026-05-03'])
        ),
      store
    )

    expect(result.previousHealthScore).toBe(90)
    expect(result.healthScore).toBe(90 - HEALTH_DAILY_DELTA_CAP)
  })

  it('unchanged score persists identically', () => {
    const store = createInMemoryHabitHealthScoreStore()
    const performed = datesEndingOn('2026-06-10', 25)
    const first = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-10',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-10',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-10', performed)
        ),
      store
    )

    const secondDay = evaluateWithHealthScorePersistence(
      HABIT_ID,
      '2026-06-11',
      (previousHealthScore) =>
        evaluateHabitHealth(
          {
            habitId: HABIT_ID,
            archetypeId: 'aim_training',
            referenceDate: '2026-06-11',
            habitCreatedAt: CREATED,
            intendedFrequency: { daysPerWeek: 5 },
            previousHealthScore,
          },
          signalsFor('2026-06-11', [...performed, '2026-06-11'])
        ),
      store
    )

    expect(secondDay.previousHealthScore).toBe(first.healthScore)
    // Same-day re-eval still sees prior day, not today's score as previous.
    expect(store.peekPreviousHealthScore(HABIT_ID, '2026-06-11')).toBe(first.healthScore)
  })

  it('ignores corrupt / backward-compat missing prior fields', () => {
    const store = createInMemoryHabitHealthScoreStore([
      {
        habitId: HABIT_ID,
        healthScore: 55,
        referenceDate: '2026-06-09',
        priorHealthScore: null,
        priorReferenceDate: null,
        updatedAt: '2026-06-09T12:00:00.000Z',
      },
    ])

    expect(store.peekPreviousHealthScore(HABIT_ID, '2026-06-10')).toBe(55)
    const record = store.persistHealthScore(HABIT_ID, '2026-06-10', 58)
    expect(record.priorHealthScore).toBe(55)
    expect(record.healthScore).toBe(58)
  })

  it('does not apply rate limit during new-habit grace even with previous', () => {
    const store = createInMemoryHabitHealthScoreStore()
    const created = '2026-06-05'
    store.persistHealthScore(HABIT_ID, '2026-06-09', 20)

    const uncapped = evaluateHabitHealth(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: '2026-06-10',
        habitCreatedAt: created,
        intendedFrequency: { daysPerWeek: 5 },
        previousHealthScore: 20,
      },
      signalsFor('2026-06-10', datesEndingOn('2026-06-10', 5), created)
    )

    expect(uncapped.evidence.inputsSummary.habitAgeDays).toBeLessThan(NEW_HABIT_GRACE_DAYS)
    expect(uncapped.previousHealthScore).toBe(20)
    // Grace: may exceed previous + daily cap (rate limit skipped).
    expect(uncapped.healthScore).toBeGreaterThan(20 + HEALTH_DAILY_DELTA_CAP)
  })
})
