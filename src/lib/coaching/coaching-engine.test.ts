import { describe, expect, it } from 'vitest'

import { CONSISTENCY_ENGINE_VERSION } from '@/lib/consistency'
import { HEALTH_ENGINE_VERSION } from '@/lib/health'
import { PERFORMANCE_ENGINE_VERSION } from '@/lib/performance'
import { READINESS_ENGINE_VERSION } from '@/lib/readiness'
import { SKILL_ENGINE_VERSION } from '@/lib/skill'
import { evaluateTrainingIntent } from '@/lib/training-intent'

import { applyReadinessGates } from './readiness-gates'
import {
  evaluateCoaching,
  evaluateLearningCoaching,
  evaluateWaterIntakeCoaching,
  COACHING_ENGINE_VERSION,
} from './index'
import type { HabitCoachingSignals } from './types'

const REFERENCE_DATE = '2026-06-10'
const HABIT_ID = 'habit-coaching-1'

function baseSignals(
  overrides: Partial<HabitCoachingSignals> = {}
): HabitCoachingSignals {
  const trainingIntent = evaluateTrainingIntent(
    {
      habitId: HABIT_ID,
      archetypeId: 'aim_training',
      referenceDate: REFERENCE_DATE,
    },
    { selectedIntent: 'IMPROVE', userDeclared: true }
  )

  return {
    trainingIntent,
    consistency: {
      habitId: HABIT_ID,
      archetypeId: 'aim_training',
      referenceDate: REFERENCE_DATE,
      currentStreak: 4,
      longestStreak: 10,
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
      archetypeId: 'aim_training',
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
      archetypeId: 'aim_training',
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
      archetypeId: 'aim_training',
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
      archetypeId: 'aim_training',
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

describe('evaluateCoaching', () => {
  it('returns coaching-v1 engine version for lifestyle adapter', () => {
    const result = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals(),
    })

    expect(result.engineVersion).toBe(COACHING_ENGINE_VERSION)
    expect(result.dailySummary.recommendedFocus).toContain('study')
    expect(result.evidence).toBeDefined()
  })

  it('is deterministic for identical contract inputs', () => {
    const context = {
      habitId: HABIT_ID,
      archetypeId: 'learning' as const,
      referenceDate: REFERENCE_DATE,
    }
    const signals = baseSignals({
      trainingIntent: evaluateTrainingIntent(
        {
          habitId: HABIT_ID,
          archetypeId: 'learning',
          referenceDate: REFERENCE_DATE,
        },
        { selectedIntent: 'MAINTAIN', userDeclared: true }
      ),
    })
    const pipeline = {
      prescription: { prescribedRecommendations: [], sessionSequence: [] },
      prioritizedFindings: [],
      dailySummary: {
        date: REFERENCE_DATE,
        primarySummary: 'Test',
        todaysWins: [],
        todaysConcerns: [],
        recommendedFocus: 'Focus',
        notableImprovements: [],
        notableRegressions: [],
      },
      explainability: {
        intent: 'MAINTAIN' as const,
        explanations: [],
        headlineReasons: [],
      },
      insights: [],
      narratives: [],
    }

    expect(evaluateCoaching(context, signals, pipeline)).toEqual(
      evaluateCoaching(context, signals, pipeline)
    )
  })

  it('excellent readiness + Improve intent keeps lifestyle focus on improvement', () => {
    const result = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        trainingIntent: evaluateTrainingIntent(
          {
            habitId: HABIT_ID,
            archetypeId: 'learning',
            referenceDate: REFERENCE_DATE,
          },
          { selectedIntent: 'IMPROVE', userDeclared: true }
        ),
        readiness: {
          ...baseSignals().readiness,
          readinessState: 'PEAK',
          readinessScore: 88,
        },
      }),
    })

    expect(result.dailySummary.recommendedFocus).toContain('weakest topic')
    expect(result.confidence).toBeGreaterThan(0)
  })

  it('poor readiness + Intensive intent surfaces readiness concern', () => {
    const result = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        trainingIntent: evaluateTrainingIntent(
          {
            habitId: HABIT_ID,
            archetypeId: 'learning',
            referenceDate: REFERENCE_DATE,
          },
          { selectedIntent: 'INTENSIVE', userDeclared: true }
        ),
        readiness: {
          ...baseSignals().readiness,
          readinessState: 'FATIGUED',
          readinessScore: 32,
        },
      }),
    })

    expect(result.dailySummary.todaysConcerns.join(' ')).toMatch(/readiness/i)
    expect(result.dailySummary.recommendedFocus).toContain('sprint')
  })

  it('weak consistency but healthy habit still produces coaching guidance', () => {
    const result = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        consistency: {
          ...baseSignals().consistency,
          attendanceRate30d: 0.35,
          currentStreak: 0,
        },
        health: {
          ...baseSignals().health,
          healthState: 'THRIVING',
          healthScore: 85,
        },
      }),
    })

    expect(result.dailySummary.todaysConcerns.join(' ')).toMatch(/attendance/i)
    expect(result.dailySummary.todaysWins.join(' ')).toMatch(/health/i)
  })

  it('missing performance data lowers confidence', () => {
    const rich = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        performance: {
          ...baseSignals().performance,
          overview: [
            {
              category: 'tracking',
              scopeName: 'Tracking',
              metricName: 'Score',
              percentOfRecentPeak: 90,
              formStatus: 'NEAR_PEAK',
              trendDirection: 'improving',
            },
          ],
        },
      }),
    })

    const sparse = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        performance: {
          ...baseSignals().performance,
          overview: [],
          confidence: 30,
        },
      }),
    })

    expect(sparse.confidence).toBeLessThanOrEqual(rich.confidence)
  })

  it('enriches Learning coaching evidence with the canonical expectation window', () => {
    const result = evaluateLearningCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        consistency: {
          ...baseSignals().consistency,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 3,
            currentStreak: 4,
            longestStreak: 6,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 3,
            vacationWindowsExcluded: 1,
          },
        },
      }),
    })

    expect(result.evidence.components.some((c) => c.id === 'expectation_window')).toBe(true)
    expect(result.evidence.inputsSummary.currentWindowSatisfied).toBe('satisfied')
    expect(result.evidence.inputsSummary.consistencyStreakCurrent).toBe(4)
    expect(result.evidence.inputsSummary.vacationWindowsExcluded).toBe(1)
    expect(result.dailySummary.todaysWins.join(' ')).toMatch(/commitment is already fulfilled/)
    expect(result.explainability.headlineReasons.join(' ')).toMatch(/weekly streak/)
  })

  it('enriches Water coaching evidence and Lifestyle narration with expectation-window signals (Initiative 2F)', () => {
    const result = evaluateWaterIntakeCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        consistency: {
          ...baseSignals().consistency,
          archetypeId: 'water_intake',
          currentStreak: 2,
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
      }),
    })

    expect(result.evidence.components.some((c) => c.id === 'expectation_window')).toBe(true)
    expect(result.evidence.inputsSummary.currentWindowSatisfied).toBe('satisfied')
    expect(result.evidence.inputsSummary.consistencyStreakCurrent).toBe(4)
    // Current streak win uses opportunity streak when canonical narration is on.
    expect(result.dailySummary.todaysWins.join(' ')).toMatch(/Current streak: 4 days/)
    expect(result.dailySummary.todaysWins.join(' ')).toMatch(/commitment is already fulfilled/)
    expect(result.dailySummary.primarySummary).toMatch(/daily window fulfilled/)
    expect(result.explainability.headlineReasons.join(' ')).toMatch(/daily streak/)
    // Water-specific focus lines are unchanged (recommendation text ownership).
    expect(result.dailySummary.recommendedFocus).toMatch(/hydration|goal|glass/i)
  })

  it('falls back to Active Streak narration for Water when consistencyStreak is absent', () => {
    const result = evaluateWaterIntakeCoaching({
      habitId: HABIT_ID,
      referenceDate: REFERENCE_DATE,
      ...baseSignals({
        consistency: {
          ...baseSignals().consistency,
          archetypeId: 'water_intake',
          currentStreak: 5,
          consistencyStreak: undefined,
        },
      }),
    })

    expect(result.evidence.components.some((c) => c.id === 'expectation_window')).toBe(false)
    expect(result.dailySummary.todaysWins.join(' ')).toContain('Current streak: 5 days')
    expect(result.dailySummary.primarySummary).not.toMatch(/window/)
  })
})

describe('applyReadinessGates', () => {
  it('caps runs when readiness is FATIGUED', () => {
    const plan = {
      prescribedRecommendations: [
        {
          recommendation: {
            category: 'tracking' as const,
            priority: 1,
            recommendationScore: 50,
            recommendationType: 'recover' as const,
            reason: 'test',
            reasons: ['test'],
            suggestedScenarios: ['Scenario A'],
            supportingEvidence: [],
          },
          prescriptions: [
            {
              scenario: 'Scenario A',
              category: 'tracking' as const,
              fatigueCost: 'HIGH' as const,
              suggestedRunsMin: 4,
              suggestedRunsMax: 5,
              rationale: 'test',
            },
          ],
        },
      ],
      sessionSequence: [],
    }

    const gated = applyReadinessGates(plan, {
      ...baseSignals().readiness,
      readinessState: 'FATIGUED',
    })

    expect(gated.prescribedRecommendations[0]?.prescriptions[0]?.suggestedRunsMax).toBeLessThanOrEqual(2)
  })
})
