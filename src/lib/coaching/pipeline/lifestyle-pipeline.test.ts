import { describe, expect, it } from 'vitest'

import { CONSISTENCY_ENGINE_VERSION } from '@/lib/consistency'
import { HEALTH_ENGINE_VERSION } from '@/lib/health'
import { PERFORMANCE_ENGINE_VERSION } from '@/lib/performance'
import { READINESS_ENGINE_VERSION } from '@/lib/readiness'
import { SKILL_ENGINE_VERSION } from '@/lib/skill'
import { evaluateTrainingIntent } from '@/lib/training-intent'

import {
  buildLifestyleDailySummary,
  buildLifestyleExplainability,
} from './lifestyle-pipeline'
import type { HabitCoachingSignals } from '../types'

const REFERENCE_DATE = '2026-06-10'
const HABIT_ID = 'habit-lifestyle-1'

const LEARNING_FOCUS = {
  MAINTAIN: 'Protect your study rhythm with a focused review session.',
  IMPROVE: 'Target your weakest topic with one deliberate study block.',
  INTENSIVE: 'Schedule a high-volume study sprint with recovery breaks.',
  WARMUP: 'Start with a short review to rebuild study momentum.',
} as const

function baseSignals(overrides: Partial<HabitCoachingSignals> = {}): HabitCoachingSignals {
  const trainingIntent = evaluateTrainingIntent(
    {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
    },
    { selectedIntent: 'IMPROVE', userDeclared: true }
  )

  return {
    trainingIntent,
    consistency: {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
      currentStreak: 2,
      longestStreak: 8,
      attendanceRate7d: 0.8,
      attendanceRate30d: 0.75,
      attendanceRate90d: 0.7,
      longTermConsistencyScore: 72,
      activeDaysThisWeek: 4,
      activeDaysThisMonth: 16,
      averageGapDays: 1.2,
      longestGapDays30d: 2,
      daysSinceLastActive: 0,
      lastActiveDate: REFERENCE_DATE,
      confidence: 80,
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        primaryActiveDayCount: 16,
        components: [],
        inputsSummary: {},
      },
      engineVersion: CONSISTENCY_ENGINE_VERSION,
    },
    health: {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
      healthScore: 78,
      healthState: 'STABLE',
      stability: 72,
      trend: {
        direction: 'stable',
        delta30d: 0,
        descriptionKey: 'health.trend.stable',
      },
      confidence: 75,
      riskIndicators: [],
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        components: [],
        inputsSummary: { recoveryPhase: 'stable' },
      },
      engineVersion: HEALTH_ENGINE_VERSION,
    },
    performance: {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
      records: [],
      scenarioRecords: [],
      categoryRecords: [],
      habitRecords: [],
      dominantFormStatus: 'STABLE',
      overview: [],
      aggregateTrend: 'stable',
      confidence: 80,
      categorySnapshots: [],
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        sampleCount: 8,
        confidence: 80,
        components: [],
        inputsSummary: {},
      },
      engineVersion: PERFORMANCE_ENGINE_VERSION,
    },
    skill: {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
      records: [],
      dominantCategory: null,
      balance: null,
      confidence: 60,
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        categoryCount: 0,
        confidence: 60,
        components: [],
        inputsSummary: {},
      },
      engineVersion: SKILL_ENGINE_VERSION,
    },
    readiness: {
      habitId: HABIT_ID,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
      readinessScore: 68,
      readinessState: 'READY',
      confidence: 75,
      inputsSummary: {
        intent: 'IMPROVE',
        dominantFormStatus: 'STABLE',
        attendanceRate30d: 0.75,
        healthState: 'STABLE',
        sessionContextSampleCount: 0,
      },
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        components: [],
        inputsSummary: {},
      },
      engineVersion: READINESS_ENGINE_VERSION,
    },
    ...overrides,
  }
}

describe('buildLifestyleDailySummary — canonical consistency narration (Initiative 2B)', () => {
  it('leaves callers unchanged when the opt-in flag is omitted (Checkoff-style)', () => {
    const summary = buildLifestyleDailySummary({
      referenceDate: REFERENCE_DATE,
      signals: baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 5,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 4,
            longestStreak: 6,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 5,
            vacationWindowsExcluded: 0,
          },
        },
      }),
      archetypeLabel: 'Learning',
      focusByIntent: LEARNING_FOCUS,
    })

    expect(summary.todaysWins.join(' ')).toContain('Current streak: 5 days')
    expect(summary.todaysWins.join(' ')).not.toMatch(/commitment is fulfilled/)
    expect(summary.primarySummary).not.toMatch(/window/)
  })

  it('uses opportunity streak for Current streak when canonical narration is opted in', () => {
    const summary = buildLifestyleDailySummary({
      referenceDate: REFERENCE_DATE,
      signals: baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 1,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 4,
            longestStreak: 6,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 3,
            vacationWindowsExcluded: 0,
          },
        },
      }),
      archetypeLabel: 'Learning',
      focusByIntent: LEARNING_FOCUS,
      adoptCanonicalConsistencyNarrative: true,
    })

    expect(summary.todaysWins.join(' ')).toMatch(/Current streak: 4 weeks/)
    expect(summary.todaysWins.join(' ')).toMatch(/weekly commitment is already fulfilled/)
    expect(summary.primarySummary).toMatch(/weekly window fulfilled/)
  })

  it('narrates overachievement without inventing a new heuristic', () => {
    const summary = buildLifestyleDailySummary({
      referenceDate: REFERENCE_DATE,
      signals: baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 2,
            longestStreak: 4,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 5,
            vacationWindowsExcluded: 0,
          },
        },
      }),
      archetypeLabel: 'Learning',
      focusByIntent: LEARNING_FOCUS,
      adoptCanonicalConsistencyNarrative: true,
    })

    expect(summary.todaysWins.join(' ')).toMatch(/fulfilled \(5\/3\)/)
    expect(summary.todaysWins.join(' ')).toMatch(/extra is valuable evidence/)
  })

  it('surfaces unsatisfied window progress as a concern', () => {
    const summary = buildLifestyleDailySummary({
      referenceDate: REFERENCE_DATE,
      signals: baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 0,
            longestStreak: 2,
            currentWindowSatisfied: false,
            currentWindowProgressCount: 1,
            vacationWindowsExcluded: 0,
          },
        },
      }),
      archetypeLabel: 'Learning',
      focusByIntent: LEARNING_FOCUS,
      adoptCanonicalConsistencyNarrative: true,
    })

    expect(summary.todaysConcerns.join(' ')).toMatch(/1\/3/)
    expect(summary.todaysConcerns.join(' ')).toMatch(/still needs attention/)
    expect(summary.primarySummary).toMatch(/weekly window 1\/3/)
  })

  it('mentions vacation continuity when the engine excluded vacation windows', () => {
    const summary = buildLifestyleDailySummary({
      referenceDate: REFERENCE_DATE,
      signals: baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'daily',
            targetCount: 1,
            currentStreak: 5,
            longestStreak: 8,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 1,
            vacationWindowsExcluded: 2,
          },
        },
      }),
      archetypeLabel: 'Learning',
      focusByIntent: LEARNING_FOCUS,
      adoptCanonicalConsistencyNarrative: true,
    })

    expect(summary.todaysWins.join(' ')).toMatch(/vacation windows/)
  })
})

describe('buildLifestyleExplainability — canonical consistency narration', () => {
  it('adds a consistency headline when the opt-in flag is set', () => {
    const plan = buildLifestyleExplainability(
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 4,
            longestStreak: 6,
            currentWindowSatisfied: false,
            currentWindowProgressCount: 2,
            vacationWindowsExcluded: 1,
          },
        },
      }),
      { adoptCanonicalConsistencyNarrative: true }
    )

    expect(plan.headlineReasons.join(' ')).toMatch(/4-window weekly streak/)
    expect(plan.headlineReasons.join(' ')).toMatch(/window not yet satisfied/)
    expect(plan.headlineReasons.join(' ')).toMatch(/Vacation: 1 window/)
  })

  it('omits consistency headlines when the opt-in flag is omitted', () => {
    const plan = buildLifestyleExplainability(
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'daily',
            targetCount: 1,
            currentStreak: 4,
            longestStreak: 6,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 1,
            vacationWindowsExcluded: 0,
          },
        },
      })
    )

    expect(plan.headlineReasons.join(' ')).not.toMatch(/Consistency:/)
  })
})
