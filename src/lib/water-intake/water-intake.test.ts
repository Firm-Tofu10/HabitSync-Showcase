import { describe, expect, it } from 'vitest'

import { getActivityArchetype } from '@/lib/archetypes/registry'
import { evaluateWaterIntakeConsistency } from '@/lib/consistency'
import { getTrainingIntentProfile } from '@/lib/training-intent/intent-profiles'

import { buildWaterCoachingProfile } from './coaching'
import {
  buildDailyWaterTotals,
  computeDailyStreak,
  computeGoalCompletionPercent,
} from './daily-aggregates'
import { buildWaterCurrentForm } from './current-form'
import { evaluateWaterIntakeHabit } from './evaluation'
import { buildHydrationTargetProfile, computeHydrationTarget } from './hydration-target'
import { parseWaterIntakeEntries, resolveDailyGoalOz } from './logging'
import type { WaterIntakeEntry } from './types'
import { DEFAULT_DAILY_GOAL_OZ, WATER_METRIC_NAMES } from './constants'

function entry(date: string, amountOz: number, logId = `${date}-${amountOz}`): WaterIntakeEntry {
  return { logId, date, amountOz }
}

describe('water intake archetype registration', () => {
  it('registers active water_intake definition with expected metrics', () => {
    const archetype = getActivityArchetype('water_intake')
    expect(archetype.status).toBe('active')
    expect(archetype.defaultCoachingSettings.enabled).toBe(true)
    expect(archetype.defaultMetrics.map((metric) => metric.name)).toEqual([
      WATER_METRIC_NAMES.INTAKE,
      WATER_METRIC_NAMES.GOAL,
      WATER_METRIC_NAMES.COMPLETION,
      WATER_METRIC_NAMES.STREAK,
    ])
    expect(archetype.defaultCategories.map((category) => category.id)).toEqual([
      'hydration',
      'consistency',
    ])
  })

  it('exposes MAINTAIN and IMPROVE intents only for water_intake', () => {
    const profile = getTrainingIntentProfile('water_intake')
    expect(profile.supportedIntents).toEqual(['MAINTAIN', 'IMPROVE'])
    expect(profile.supportedIntents).not.toContain('WARMUP')
    expect(profile.supportedIntents).not.toContain('INTENSIVE')
  })
})

describe('water logging and aggregates', () => {
  it('parses multiple entries per day from log rows', () => {
    const rows = parseWaterIntakeEntries([
      {
        id: 'a',
        date: '2026-06-04',
        source: 'water_intake',
        session_timestamp: null,
        created_at: null,
        metadata: null,
        log_entries: [
          { value: 8, metrics: { name: WATER_METRIC_NAMES.INTAKE } },
          { value: 16, metrics: { name: WATER_METRIC_NAMES.INTAKE } },
        ],
      },
    ])

    expect(rows).toHaveLength(2)
    expect(buildDailyWaterTotals(rows)['2026-06-04']).toBe(24)
  })

  it('computes goal completion and streak', () => {
    const entries = [
      entry('2026-06-04', 64),
      entry('2026-06-03', 64),
      entry('2026-06-02', 32),
    ]
    const totals = buildDailyWaterTotals(entries)
    expect(computeGoalCompletionPercent(totals['2026-06-04'], 64)).toBe(100)
    expect(computeDailyStreak(totals, 64, '2026-06-04')).toBe(2)
  })

  it('resolves daily goal from metrics with fallback', () => {
    expect(
      resolveDailyGoalOz([{ name: WATER_METRIC_NAMES.GOAL, target: 80 }], DEFAULT_DAILY_GOAL_OZ)
    ).toBe(80)
    expect(resolveDailyGoalOz([], DEFAULT_DAILY_GOAL_OZ)).toBe(DEFAULT_DAILY_GOAL_OZ)
  })
})

describe('water coaching states', () => {
  it('returns EXCELLENT when goal met with strong streak', () => {
    const entries = [
      entry('2026-06-04', 72),
      entry('2026-06-03', 68),
      entry('2026-06-02', 66),
      entry('2026-06-01', 64),
      entry('2026-05-31', 70),
      entry('2026-05-30', 65),
      entry('2026-05-29', 64),
    ]
    const profile = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(profile.state).toBe('EXCELLENT')
    expect(profile.insights.some((insight) => insight.type === 'streak_growth')).toBe(true)
  })

  it('returns BELOW_TARGET when today is under 80%', () => {
    const profile = buildWaterCoachingProfile({
      entries: [entry('2026-06-04', 20)],
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(profile.state).toBe('BELOW_TARGET')
  })

  it('flags chronic under-target intake', () => {
    const entries = [
      entry('2026-06-04', 30),
      entry('2026-06-03', 28),
      entry('2026-06-02', 32),
      entry('2026-06-01', 24),
      entry('2026-05-31', 20),
      entry('2026-05-30', 26),
      entry('2026-05-29', 22),
    ]
    const profile = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(profile.state).toBe('INCONSISTENT')
    expect(profile.insights.some((insight) => insight.type === 'chronic_under_target')).toBe(true)
  })
})

describe('water coaching — canonical Consistency Engine consumption (Initiative 2A)', () => {
  it('reads streaks from a supplied ConsistencyResult rather than recomputing them from entries', () => {
    const entries = [entry('2026-06-04', 64)]
    const consistency = evaluateWaterIntakeConsistency({
      habitId: 'water-1',
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    // Deliberately diverge the injected result from what recomputing `entries`
    // would produce — if the coaching profile echoes these values back, it
    // proves it is reading the supplied engine result, not re-deriving its own.
    const injected = {
      ...consistency,
      currentStreak: 42,
      streakVariants: consistency.streakVariants?.map((variant) =>
        variant.id === 'goal_met' ? { ...variant, currentStreak: 99 } : variant
      ),
    }

    const profile = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
      consistency: injected,
    })

    expect(profile.currentStreak).toBe(99)
    expect(profile.loggingStreak).toBe(42)
  })

  it('produces identical streaks whether the caller supplies a precomputed ConsistencyResult or omits it', () => {
    const entries = [
      entry('2026-06-04', 64),
      entry('2026-06-03', 64),
      entry('2026-06-02', 32),
    ]
    const consistency = evaluateWaterIntakeConsistency({
      habitId: 'water-1',
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })

    const withSupplied = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
      consistency,
    })
    const withoutSupplied = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })

    expect(withSupplied.currentStreak).toBe(withoutSupplied.currentStreak)
    expect(withSupplied.loggingStreak).toBe(withoutSupplied.loggingStreak)
    expect(withSupplied.state).toBe(withoutSupplied.state)
  })

  it("derives the goal streak from the engine's goal_met streak variant (day-based, ADR-002 fallback-tolerant)", () => {
    // No entry yet for the reference date — ADR-002's today-inactive fallback
    // should still report the 2-day streak through yesterday rather than 0.
    const entries = [entry('2026-06-03', 64), entry('2026-06-02', 64)]
    const profile = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(profile.currentStreak).toBe(2)
  })

  it('flags INCONSISTENT from the engine\'s activeDaysThisWeek rather than a locally recounted logged-day total', () => {
    // 4 logged days this week, only 1 meets the goal (25% hit rate), but no day
    // falls below 80% of goal — so this is the loggedDays/weeklyHitRate branch,
    // not the chronic-under-target branch.
    const entries = [
      entry('2026-06-04', 64),
      entry('2026-06-03', 55),
      entry('2026-06-02', 55),
      entry('2026-06-01', 55),
    ]
    const profile = buildWaterCoachingProfile({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(profile.state).toBe('INCONSISTENT')
    expect(profile.insights.some((insight) => insight.type === 'chronic_under_target')).toBe(false)
  })
})

describe('water current form', () => {
  it('reports Near Peak for high execution adherence', () => {
    const entries = [
      '2026-06-04',
      '2026-06-03',
      '2026-06-02',
      '2026-06-01',
      '2026-05-31',
      '2026-05-30',
      '2026-05-29',
    ].map((date) => entry(date, 70))
    const form = buildWaterCurrentForm({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(['Near Peak', 'On Track']).toContain(form.status)
  })

  it('reports Declining when recent trend drops within the calendar week', () => {
    const entries = [
      entry('2026-06-04', 16),
      entry('2026-06-03', 20),
      entry('2026-06-02', 18),
      entry('2026-06-01', 60),
      entry('2026-05-31', 62),
      entry('2026-05-30', 64),
      entry('2026-05-29', 66),
    ]
    const form = buildWaterCurrentForm({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(form.status).toBe('Declining')
  })

  it('uses calendar week only for trend direction (excludes prior week)', () => {
    // Wednesday 2026-07-08 — prior-week high intake must not affect this week's trend.
    const entries = [
      entry('2026-07-08', 16),
      entry('2026-07-07', 20),
      entry('2026-07-06', 64),
      entry('2026-07-05', 80),
      entry('2026-07-04', 80),
    ]
    const form = buildWaterCurrentForm({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-07-08',
    })
    expect(form.trendDirection).toBe('down')
  })

  it('reads streakDays from a supplied ConsistencyResult goal_met variant (Initiative 2D)', () => {
    const entries = [entry('2026-06-04', 64)]
    const consistency = evaluateWaterIntakeConsistency({
      habitId: 'water-1',
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    const injected = {
      ...consistency,
      streakVariants: consistency.streakVariants?.map((variant) =>
        variant.id === 'goal_met' ? { ...variant, currentStreak: 11 } : variant
      ),
    }

    const form = buildWaterCurrentForm({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
      consistency: injected,
    })

    expect(form.streakDays).toBe(11)
  })
})

describe('water evaluation', () => {
  it('measures goal completion, consistency, streak, and follow-through', () => {
    const entries = [
      entry('2026-06-04', 64),
      entry('2026-06-03', 64),
      entry('2026-06-02', 20),
      entry('2026-06-01', 64),
    ]
    const evaluation = evaluateWaterIntakeHabit({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(evaluation.goalCompletionRate).toBeGreaterThan(0)
    expect(evaluation.weeklyConsistency).toBeGreaterThanOrEqual(0)
    expect(evaluation.streakMaintenanceDays).toBeGreaterThanOrEqual(1)
    expect(evaluation.effectivenessScore).toBeGreaterThan(0)
  })

  it('reads streakMaintenanceDays from a supplied ConsistencyResult goal_met variant (Initiative 2D)', () => {
    const entries = [entry('2026-06-04', 64), entry('2026-06-03', 64)]
    const consistency = evaluateWaterIntakeConsistency({
      habitId: 'water-1',
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    const injected = {
      ...consistency,
      streakVariants: consistency.streakVariants?.map((variant) =>
        variant.id === 'goal_met' ? { ...variant, currentStreak: 17 } : variant
      ),
    }

    const evaluation = evaluateWaterIntakeHabit({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
      consistency: injected,
    })

    expect(evaluation.streakMaintenanceDays).toBe(17)
  })

  it('matches computeDailyStreak when ConsistencyResult is self-evaluated', () => {
    const entries = [
      entry('2026-06-04', 64),
      entry('2026-06-03', 64),
      entry('2026-06-02', 32),
    ]
    const totals = buildDailyWaterTotals(entries)
    const evaluation = evaluateWaterIntakeHabit({
      entries,
      dailyGoalOz: 64,
      referenceDate: '2026-06-04',
    })
    expect(evaluation.streakMaintenanceDays).toBe(computeDailyStreak(totals, 64, '2026-06-04'))
  })
})

describe('hydration target framework', () => {
  it('uses safe default without profile input', () => {
    expect(computeHydrationTarget()).toBe(DEFAULT_DAILY_GOAL_OZ)
    const profile = buildHydrationTargetProfile({})
    expect(profile.profileApplied).toBe(false)
    expect(profile.recommendedDailyOz).toBeGreaterThanOrEqual(48)
  })

  it('adjusts target when profile fields are provided', () => {
    const profile = buildHydrationTargetProfile({
      weightLbs: 180,
      activityLevel: 'high',
      climate: 'hot',
      exerciseMinutes: 60,
    })
    expect(profile.profileApplied).toBe(true)
    expect(profile.recommendedDailyOz).toBeGreaterThan(DEFAULT_DAILY_GOAL_OZ)
  })
})
