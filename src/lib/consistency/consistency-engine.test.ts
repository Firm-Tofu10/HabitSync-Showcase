import { describe, expect, it } from 'vitest'

import { evaluateConsistency } from './evaluate'
import { evaluateAimTrainingConsistency } from './adapters/aim'
import { evaluateLearningConsistency } from './adapters/learning'
import { evaluateWaterIntakeConsistency } from './adapters/water'
import { computeConsistencyStreak } from './streak'
import type { ConsistencyEvaluationContext } from './types'

const BASE_CONTEXT: ConsistencyEvaluationContext = {
  habitId: 'habit-1',
  archetypeId: 'aim_training',
  referenceDate: '2026-06-10',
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

describe('evaluateConsistency', () => {
  it('is deterministic for identical inputs', () => {
    const signals = { performedDateKeys: datesEndingOn('2026-06-10', 20) }
    const first = evaluateConsistency(BASE_CONTEXT, signals)
    const second = evaluateConsistency(BASE_CONTEXT, signals)
    expect(first).toEqual(second)
  })

  it('continues streak when today is not yet logged (P0)', () => {
    const active = ['2026-06-08', '2026-06-09']
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: active,
      activeDateKeys: active,
    })
    expect(result.currentStreak).toBe(2)
    expect(result.engineVersion).toBe('consistency-v1')
    expect(result.confidence).toBeGreaterThan(0)
    expect(result.confidence).toBeLessThanOrEqual(100)
  })

  it('resets streak after a calendar gap (streak break)', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-08', '2026-06-09', '2026-06-10']
    const result = evaluateConsistency(
      { ...BASE_CONTEXT, referenceDate: '2026-06-10' },
      { performedDateKeys: active, activeDateKeys: active }
    )
    expect(result.currentStreak).toBe(3)
    expect(result.longestStreak).toBe(3)
  })

  it('handles long gaps with low attendance rates', () => {
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: ['2026-05-01', '2026-05-03'],
      activeDateKeys: ['2026-05-01', '2026-05-03'],
    })
    expect(result.attendanceRate90d).toBeLessThan(0.1)
    expect(result.daysSinceLastActive).toBeGreaterThan(20)
    expect(result.longTermConsistencyScore).toBeLessThan(20)
  })

  it('reflects gradual recovery with improving 7d rate', () => {
    const recent = datesEndingOn('2026-06-10', 5, 1)
    const sparsePast = ['2026-03-01', '2026-03-15']
    const active = [...sparsePast, ...recent].sort((a, b) => a.localeCompare(b))
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: active,
      activeDateKeys: active,
    })
    expect(result.attendanceRate7d).toBeGreaterThan(result.attendanceRate90d)
    expect(result.currentStreak).toBe(5)
  })

  it('supports multiple intended frequencies', () => {
    const active = ['2026-06-06', '2026-06-08', '2026-06-10']
    const lowFrequency = evaluateConsistency(
      { ...BASE_CONTEXT, intendedFrequency: { daysPerWeek: 2 } },
      { performedDateKeys: active, activeDateKeys: active }
    )
    const highFrequency = evaluateConsistency(
      { ...BASE_CONTEXT, intendedFrequency: { daysPerWeek: 7 } },
      { performedDateKeys: active, activeDateKeys: active }
    )
    expect(lowFrequency.attendanceRate7d).toBeGreaterThan(highFrequency.attendanceRate7d)
  })

  it('handles sparse logging with low confidence metrics', () => {
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: ['2026-06-09'],
      activeDateKeys: ['2026-06-09'],
    })
    expect(result.currentStreak).toBe(1)
    expect(result.attendanceRate30d).toBeLessThan(0.2)
    expect(result.evidence.components.length).toBeGreaterThanOrEqual(5)
  })

  it('produces high consistency for steady daily rhythm', () => {
    const active = datesEndingOn('2026-06-10', 30, 1)
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: active,
      activeDateKeys: active,
    })
    expect(result.attendanceRate30d).toBeGreaterThan(0.8)
    expect(result.longTermConsistencyScore).toBeGreaterThan(70)
    expect(result.currentStreak).toBeGreaterThanOrEqual(7)
  })

  it('emits evidence for every primary metric', () => {
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: datesEndingOn('2026-06-10', 10),
    })
    const ids = result.evidence.components.map((component) => component.id)
    expect(ids).toContain('current_streak')
    expect(ids).toContain('attendance_30d')
    expect(ids).toContain('long_term_consistency')
  })

  it('omits consistencyStreak when no expectationWindow is configured (backward compatible)', () => {
    const result = evaluateConsistency(BASE_CONTEXT, {
      performedDateKeys: datesEndingOn('2026-06-10', 10),
    })
    expect(result.consistencyStreak).toBeUndefined()
    expect(result.evidence.components.some((c) => c.id === 'canonical_streak')).toBe(false)
  })

  it('computes consistencyStreak end-to-end when expectationWindow is configured', () => {
    // 2 sessions/week for 3 consecutive weeks, referenceDate at the end of week 3.
    const active = [
      '2026-05-19',
      '2026-05-21',
      '2026-05-26',
      '2026-05-28',
      '2026-06-02',
      '2026-06-04',
    ]
    const result = evaluateConsistency(
      {
        ...BASE_CONTEXT,
        referenceDate: '2026-06-07',
        expectationWindow: { frequency: 'weekly', targetCount: 2 },
      },
      { performedDateKeys: active, activeDateKeys: active }
    )

    expect(result.consistencyStreak).toBeDefined()
    expect(result.consistencyStreak?.currentStreak).toBe(3)
    expect(result.consistencyStreak?.longestStreak).toBe(3)
    expect(result.consistencyStreak?.currentWindowSatisfied).toBe(true)
    expect(result.evidence.components.some((c) => c.id === 'canonical_streak')).toBe(true)
  })

  it('propagates vacationDateKeys into both canonical Streak and Active Streak', () => {
    const active = ['2026-05-19', '2026-05-21', '2026-06-02', '2026-06-04']
    const vacationDateKeys = ['2026-05-25', '2026-05-26', '2026-05-27', '2026-05-28']

    const result = evaluateConsistency(
      {
        ...BASE_CONTEXT,
        referenceDate: '2026-06-07',
        expectationWindow: { frequency: 'weekly', targetCount: 2 },
      },
      { performedDateKeys: active, activeDateKeys: active, vacationDateKeys }
    )

    // Week 1 (satisfied) + vacation week (transparent, not counted) + week 3
    // (satisfied) = 2 satisfied windows preserved across the pause, not reset to 0.
    expect(result.consistencyStreak?.currentStreak).toBe(2)
    expect(result.consistencyStreak?.vacationWindowsExcluded).toBe(1)
    // Active Streak also receives vacationDateKeys (Contract C9 day-walk pause).
    expect(result.currentStreak).toBe(
      computeConsistencyStreak(active, {
        referenceDate: '2026-06-07',
        vacationDateKeys,
      })
    )
  })

  it('Active Streak: Activity → Activity → Vacation → Vacation → Activity stays continuous', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-05']
    const vacationDateKeys = ['2026-06-03', '2026-06-04']

    const result = evaluateConsistency(
      { ...BASE_CONTEXT, referenceDate: '2026-06-05' },
      { performedDateKeys: active, activeDateKeys: active, vacationDateKeys }
    )

    expect(result.currentStreak).toBe(3)
    expect(result.longestStreak).toBe(3)
  })

  it('applies maxFallbackGapDays from the evaluation context to Active Streak', () => {
    const active = ['2026-06-01', '2026-06-02', '2026-06-03']
    const bounded = evaluateConsistency(
      { ...BASE_CONTEXT, referenceDate: '2026-06-10', maxFallbackGapDays: 1 },
      { performedDateKeys: active, activeDateKeys: active }
    )
    expect(bounded.currentStreak).toBe(0)

    const unbounded = evaluateConsistency(
      { ...BASE_CONTEXT, referenceDate: '2026-06-10', maxFallbackGapDays: Infinity },
      { performedDateKeys: active, activeDateKeys: active }
    )
    expect(unbounded.currentStreak).toBe(3)
  })
})

describe('archetype adapters', () => {
  it('aim adapter matches engine streak semantics', () => {
    const logs = datesEndingOn('2026-06-10', 5).map((date) => ({
      logId: `log-${date}`,
      date,
      performedAt: `${date}T12:00:00.000Z`,
      loggedAt: null,
      sessionTimestamp: null,
      scenarioId: null,
      scenarioName: 'Test',
      source: 'manual',
      isImported: false,
      accuracy: 90,
      score: 100,
      kills: null,
      misses: null,
    }))

    const result = evaluateAimTrainingConsistency({
      habitId: 'habit-1',
      logs,
      referenceDate: '2026-06-10',
    })

    expect(result.currentStreak).toBe(
      computeConsistencyStreak(datesEndingOn('2026-06-10', 5), { referenceDate: '2026-06-10' })
    )
  })

  it('water adapter exposes logging and goal streak variants', () => {
    const result = evaluateWaterIntakeConsistency({
      habitId: 'water-1',
      dailyGoalOz: 64,
      referenceDate: '2026-06-10',
      entries: [
        { id: '1', habitId: 'water-1', date: '2026-06-08', amountOz: 48, createdAt: null },
        { id: '2', habitId: 'water-1', date: '2026-06-09', amountOz: 70, createdAt: null },
        { id: '3', habitId: 'water-1', date: '2026-06-10', amountOz: 32, createdAt: null },
      ],
    })

    expect(result.streakVariants).toHaveLength(2)
    const logging = result.streakVariants?.find((variant) => variant.id === 'logging')
    const goal = result.streakVariants?.find((variant) => variant.id === 'goal_met')
    expect(logging?.currentStreak).toBe(3)
    expect(goal?.currentStreak).toBe(1)
  })

  it('learning adapter uses active study days', () => {
    const result = evaluateLearningConsistency({
      habitId: 'learning-1',
      referenceDate: '2026-06-10',
      sessions: [
        {
          id: '1',
          habitId: 'learning-1',
          date: '2026-06-09',
          durationMinutes: 30,
          lessonCompleted: true,
          topic: 'TS',
          createdAt: null,
        },
        {
          id: '2',
          habitId: 'learning-1',
          date: '2026-06-10',
          durationMinutes: 45,
          lessonCompleted: true,
          topic: 'React',
          createdAt: null,
        },
      ],
    })

    expect(result.currentStreak).toBe(2)
    expect(result.attendanceRate7d).toBeGreaterThan(0)
  })
})
