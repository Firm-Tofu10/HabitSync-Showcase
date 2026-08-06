import { describe, expect, it } from 'vitest'

import { CONSISTENCY_ENGINE_VERSION } from '@/lib/consistency'
import { HEALTH_ENGINE_VERSION } from '@/lib/health'
import { PERFORMANCE_ENGINE_VERSION } from '@/lib/performance'
import { SKILL_ENGINE_VERSION } from '@/lib/skill'
import { evaluateTrainingIntent } from '@/lib/training-intent'

import {
  evaluateReadiness,
  READINESS_ENGINE_VERSION,
} from './index'
import type { HabitReadinessSignals } from './types'

const REFERENCE_DATE = '2026-06-10'
const HABIT_ID = 'habit-readiness-1'

function trainingIntent(
  intent: 'WARMUP' | 'IMPROVE' | 'MAINTAIN' | 'INTENSIVE' = 'IMPROVE'
) {
  return evaluateTrainingIntent(
    {
      habitId: HABIT_ID,
      archetypeId: 'aim_training',
      referenceDate: REFERENCE_DATE,
    },
    { selectedIntent: intent, userDeclared: true }
  )
}

function baseSignals(
  overrides: Partial<HabitReadinessSignals> = {}
): HabitReadinessSignals {
  return {
    trainingIntent: trainingIntent('IMPROVE'),
    consistency: {
      habitId: HABIT_ID,
      archetypeId: 'aim_training',
      referenceDate: REFERENCE_DATE,
      currentStreak: 5,
      longestStreak: 12,
      attendanceRate7d: 0.8,
      attendanceRate30d: 0.75,
      attendanceRate90d: 0.7,
      longTermConsistencyScore: 72,
      activeDaysThisWeek: 4,
      activeDaysThisMonth: 18,
      averageGapDays: 1.2,
      longestGapDays30d: 2,
      daysSinceLastActive: 0,
      lastActiveDate: REFERENCE_DATE,
      confidence: 80,
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        primaryActiveDayCount: 18,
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
      overview: [
        {
          category: 'tracking',
          scopeName: 'Tracking',
          metricName: 'Score',
          percentOfRecentPeak: 92,
          formStatus: 'NEAR_PEAK',
          trendDirection: 'improving',
        },
        {
          category: 'clicking',
          scopeName: 'Clicking',
          metricName: 'Score',
          percentOfRecentPeak: 85,
          formStatus: 'STABLE',
          trendDirection: 'stable',
        },
      ],
      aggregateTrend: 'stable',
      confidence: 80,
      categorySnapshots: [],
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        sampleCount: 10,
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
      records: [
        {
          category: 'tracking',
          metricId: 'score',
          metricName: 'Score',
          unit: null,
          direction: 'higher_better',
          skillRating: 68,
          confidence: 70,
          components: { historical: 65, currentForm: 72, confidence: 70 },
          weightedSessions: 12,
          weightedAverage: 7000,
          bestValue: 8000,
          historicalPercent: 65,
          currentFormPercent: 72,
          sampleCount: 12,
          trendDirection: 'improving',
        },
      ],
      dominantCategory: 'tracking',
      balance: 'specialized',
      confidence: 70,
      evidence: {
        evaluatedAt: REFERENCE_DATE,
        categoryCount: 1,
        confidence: 70,
        components: [],
        inputsSummary: {},
      },
      engineVersion: SKILL_ENGINE_VERSION,
    },
    sessionContext: [
      {
        category: 'tracking',
        warmupPercent: 18,
        fatigueRate: 22,
        sessionSampleCount: 4,
      },
    ],
    ...overrides,
  }
}

describe('evaluateReadiness', () => {
  it('is deterministic for the same contract inputs', () => {
    const context = {
      habitId: HABIT_ID,
      archetypeId: 'aim_training' as const,
      referenceDate: REFERENCE_DATE,
    }
    const signals = baseSignals()

    expect(evaluateReadiness(context, signals)).toEqual(
      evaluateReadiness(context, signals)
    )
  })

  it('returns readiness-v1 engine version', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals()
    )

    expect(result.engineVersion).toBe(READINESS_ENGINE_VERSION)
    expect(result.evidence).toBeDefined()
    expect(result.confidence).toBeGreaterThanOrEqual(0)
    expect(result.confidence).toBeLessThanOrEqual(100)
  })

  it('excellent health + Improve intent yields READY or PEAK', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        trainingIntent: trainingIntent('IMPROVE'),
        health: {
          ...baseSignals().health,
          healthState: 'THRIVING',
          healthScore: 90,
          evidence: {
            ...baseSignals().health.evidence,
            inputsSummary: { recoveryPhase: 'stable' },
          },
        },
      })
    )

    expect(['READY', 'PEAK']).toContain(result.readinessState)
    expect(result.readinessScore).toBeGreaterThanOrEqual(55)
  })

  it('poor health + Intensive intent can still train without auto-COLD for moderate form', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        trainingIntent: trainingIntent('INTENSIVE'),
        health: {
          ...baseSignals().health,
          healthState: 'AT_RISK',
          healthScore: 42,
          evidence: {
            ...baseSignals().health.evidence,
            inputsSummary: { recoveryPhase: 'disrupted' },
          },
        },
        performance: {
          ...baseSignals().performance,
          dominantFormStatus: 'STABLE',
          overview: [
            {
              category: 'tracking',
              scopeName: 'Tracking',
              metricName: 'Score',
              percentOfRecentPeak: 80,
              formStatus: 'STABLE',
              trendDirection: 'stable',
            },
          ],
        },
      })
    )

    expect(result.readinessState).not.toBe('COLD')
  })

  it('strong skill + weak health lowers score but remains explainable', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        health: {
          ...baseSignals().health,
          healthState: 'CRITICAL',
          healthScore: 28,
          evidence: {
            ...baseSignals().health.evidence,
            inputsSummary: { recoveryPhase: 'dormant' },
          },
        },
        skill: {
          ...baseSignals().skill,
          records: [
            {
              ...baseSignals().skill.records[0],
              skillRating: 82,
              confidence: 85,
            },
          ],
          confidence: 85,
        },
      })
    )

    expect(result.readinessScore).toBeLessThan(
      evaluateReadiness(
        {
          habitId: HABIT_ID,
          archetypeId: 'aim_training',
          referenceDate: REFERENCE_DATE,
        },
        baseSignals()
      ).readinessScore
    )
    expect(result.evidence.components.length).toBeGreaterThan(0)
  })

  it('strong health + low consistency uses attendance rate not streak alone', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 0,
          attendanceRate30d: 0.82,
          longTermConsistencyScore: 70,
        },
        health: {
          ...baseSignals().health,
          healthState: 'THRIVING',
          healthScore: 88,
        },
      })
    )

    expect(result.readinessState).not.toBe('COLD')
    expect(result.readinessScore).toBeGreaterThan(40)
  })

  it('P0: streak break with strong 30-day attendance does not collapse to COLD', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 0,
          attendanceRate30d: 0.86,
          longTermConsistencyScore: 76,
          daysSinceLastActive: 1,
        },
        health: {
          ...baseSignals().health,
          healthState: 'STABLE',
          evidence: {
            ...baseSignals().health.evidence,
            inputsSummary: { recoveryPhase: 'stable' },
          },
        },
      })
    )

    expect(result.readinessState).not.toBe('COLD')
    expect(result.evidence.inputsSummary.currentStreak).toBe(0)
    expect(result.evidence.inputsSummary.attendanceRate30d).toBeGreaterThan(0.8)
  })

  it('includes canonical expectation-window evidence without changing readiness score', () => {
    const withoutCanonical = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 2,
          attendanceRate30d: 0.8,
        },
      })
    )

    const withCanonical = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        consistency: {
          ...baseSignals().consistency,
          currentStreak: 2,
          attendanceRate30d: 0.8,
          consistencyStreak: {
            frequency: 'weekly',
            targetCount: 5,
            currentStreak: 3,
            longestStreak: 5,
            currentWindowSatisfied: true,
            currentWindowProgressCount: 5,
            vacationWindowsExcluded: 1,
          },
        },
      })
    )

    expect(withCanonical.readinessScore).toBe(withoutCanonical.readinessScore)
    expect(withCanonical.readinessState).toBe(withoutCanonical.readinessState)
    expect(withCanonical.evidence.components.some((c) => c.id === 'expectation_window')).toBe(true)
    expect(withCanonical.evidence.inputsSummary.currentWindowSatisfied).toBe('satisfied')
    expect(withCanonical.evidence.inputsSummary.consistencyStreakCurrent).toBe(3)
    expect(withCanonical.evidence.inputsSummary.vacationWindowsExcluded).toBe(1)
  })

  it('recovery after poor readiness improves with stable health and attendance', () => {
    const poor = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        health: {
          ...baseSignals().health,
          healthState: 'CRITICAL',
          evidence: {
            ...baseSignals().health.evidence,
            inputsSummary: { recoveryPhase: 'dormant' },
          },
        },
        performance: {
          ...baseSignals().performance,
          dominantFormStatus: 'BELOW_BASELINE',
          overview: [
            {
              category: 'tracking',
              scopeName: 'Tracking',
              metricName: 'Score',
              percentOfRecentPeak: 55,
              formStatus: 'BELOW_BASELINE',
              trendDirection: 'declining',
            },
          ],
        },
        sessionContext: [
          {
            category: 'tracking',
            warmupPercent: 55,
            fatigueRate: 48,
            sessionSampleCount: 2,
          },
        ],
      })
    )

    const recovered = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals()
    )

    expect(recovered.readinessScore).toBeGreaterThan(poor.readinessScore)
    expect(recovered.readinessState).not.toBe(poor.readinessState)
  })

  it('missing session context lowers confidence', () => {
    const withContext = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals()
    )

    const withoutContext = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({ sessionContext: undefined })
    )

    expect(withoutContext.confidence).toBeLessThanOrEqual(withContext.confidence)
    expect(withoutContext.inputsSummary.sessionContextSampleCount).toBe(0)
  })

  it('different intents produce different readiness for identical Tier 1 inputs', () => {
    const context = {
      habitId: HABIT_ID,
      archetypeId: 'aim_training' as const,
      referenceDate: REFERENCE_DATE,
    }
    const tier1Base: HabitReadinessSignals = {
      ...baseSignals(),
      performance: {
        ...baseSignals().performance,
        dominantFormStatus: 'STABLE',
        overview: [
          {
            category: 'tracking',
            scopeName: 'Tracking',
            metricName: 'Score',
            percentOfRecentPeak: 82,
            formStatus: 'STABLE',
            trendDirection: 'stable',
          },
        ],
      },
      sessionContext: [
        {
          category: 'tracking',
          warmupPercent: 32,
          fatigueRate: 30,
          sessionSampleCount: 3,
        },
      ],
    }

    const warmup = evaluateReadiness(context, {
      ...tier1Base,
      trainingIntent: trainingIntent('WARMUP'),
    })
    const intensive = evaluateReadiness(context, {
      ...tier1Base,
      trainingIntent: trainingIntent('INTENSIVE'),
    })

    expect(warmup.readinessScore).toBeGreaterThan(intensive.readinessScore)
    expect(warmup.inputsSummary.intent).toBe('WARMUP')
    expect(intensive.inputsSummary.intent).toBe('INTENSIVE')
  })

  it('returns FATIGUED when session fatigue exceeds intent tolerance', () => {
    const result = evaluateReadiness(
      {
        habitId: HABIT_ID,
        archetypeId: 'aim_training',
        referenceDate: REFERENCE_DATE,
      },
      baseSignals({
        trainingIntent: trainingIntent('WARMUP'),
        sessionContext: [
          {
            category: 'clicking',
            warmupPercent: 20,
            fatigueRate: 62,
            sessionSampleCount: 5,
          },
        ],
      })
    )

    expect(result.readinessState).toBe('FATIGUED')
  })

  it('core evaluate imports only contract types from upstream engines', async () => {
    const source = await import('node:fs/promises').then((fs) =>
      fs.readFile(new URL('./evaluate.ts', import.meta.url), 'utf8')
    )

    expect(source).not.toMatch(/evaluateAim|evaluateConsistency|evaluateHabitHealth|evaluateSkill|evaluateTrainingIntent/)
    expect(source).toMatch(/evaluateReadiness/)
  })
})
