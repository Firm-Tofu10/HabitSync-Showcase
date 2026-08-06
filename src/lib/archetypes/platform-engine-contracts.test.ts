import { describe, expect, it } from 'vitest'

import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  evaluateAimTrainingConsistency,
  evaluateLearningConsistency,
  evaluateWaterIntakeConsistency,
  CONSISTENCY_ENGINE_VERSION,
} from '@/lib/consistency'
import {
  evaluateAimTrainingHealth,
  evaluateLearningHealth,
  evaluateWaterIntakeHealth,
  HEALTH_ENGINE_VERSION,
} from '@/lib/health'
import {
  evaluateAimTrainingPerformance,
  evaluateLearningPerformance,
  evaluateWaterIntakePerformance,
  PERFORMANCE_ENGINE_VERSION,
} from '@/lib/performance'
import {
  evaluateAimTrainingSkill,
  emptySkillResult,
  SKILL_ENGINE_VERSION,
} from '@/lib/skill'
import {
  evaluateAimTrainingIntent,
  evaluateLearningTrainingIntent,
  evaluateWaterIntakeTrainingIntent,
  TRAINING_INTENT_ENGINE_VERSION,
} from '@/lib/training-intent'
import {
  evaluateAimTrainingReadiness,
  evaluateLearningReadiness,
  evaluateWaterIntakeReadiness,
  READINESS_ENGINE_VERSION,
} from '@/lib/readiness'
import {
  evaluateAimTrainingCoaching,
  evaluateLearningCoaching,
  evaluateWaterIntakeCoaching,
  COACHING_ENGINE_VERSION,
} from '@/lib/coaching'

import type { HabitPlatformSummary } from './platform-analytics'

const REFERENCE_DATE = '2026-06-10'

function assertEngineContracts(summary: Pick<
  HabitPlatformSummary,
  | 'habitConsistency'
  | 'habitHealth'
  | 'habitPerformance'
  | 'habitSkill'
  | 'trainingIntent'
  | 'habitReadiness'
  | 'habitCoaching'
  | 'habitId'
  | 'archetypeId'
>) {
  expect(summary.habitConsistency.habitId).toBe(summary.habitId)
  expect(summary.habitConsistency.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitConsistency.engineVersion).toBe(CONSISTENCY_ENGINE_VERSION)
  expect(summary.habitConsistency.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitConsistency.confidence).toBeLessThanOrEqual(100)
  expect(summary.habitConsistency.evidence).toBeDefined()

  expect(summary.habitHealth.habitId).toBe(summary.habitId)
  expect(summary.habitHealth.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitHealth.engineVersion).toBe(HEALTH_ENGINE_VERSION)
  expect(summary.habitHealth.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitHealth.evidence).toBeDefined()

  expect(summary.habitPerformance.habitId).toBe(summary.habitId)
  expect(summary.habitPerformance.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitPerformance.engineVersion).toBe(PERFORMANCE_ENGINE_VERSION)
  expect(summary.habitPerformance.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitPerformance.evidence).toBeDefined()

  expect(summary.habitSkill.habitId).toBe(summary.habitId)
  expect(summary.habitSkill.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitSkill.engineVersion).toBe(SKILL_ENGINE_VERSION)
  expect(summary.habitSkill.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitSkill.evidence).toBeDefined()

  expect(summary.trainingIntent.habitId).toBe(summary.habitId)
  expect(summary.trainingIntent.archetypeId).toBe(summary.archetypeId)
  expect(summary.trainingIntent.engineVersion).toBe(TRAINING_INTENT_ENGINE_VERSION)
  expect(summary.trainingIntent.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.trainingIntent.confidence).toBeLessThanOrEqual(100)
  expect(summary.trainingIntent.evidence).toBeDefined()
  expect(summary.trainingIntent.profile).toBeDefined()

  expect(summary.habitReadiness.habitId).toBe(summary.habitId)
  expect(summary.habitReadiness.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitReadiness.engineVersion).toBe(READINESS_ENGINE_VERSION)
  expect(summary.habitReadiness.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitReadiness.confidence).toBeLessThanOrEqual(100)
  expect(summary.habitReadiness.evidence).toBeDefined()
  expect(summary.habitReadiness.readinessState).toBeDefined()

  expect(summary.habitCoaching.habitId).toBe(summary.habitId)
  expect(summary.habitCoaching.archetypeId).toBe(summary.archetypeId)
  expect(summary.habitCoaching.engineVersion).toBe(COACHING_ENGINE_VERSION)
  expect(summary.habitCoaching.confidence).toBeGreaterThanOrEqual(0)
  expect(summary.habitCoaching.confidence).toBeLessThanOrEqual(100)
  expect(summary.habitCoaching.evidence).toBeDefined()
  expect(summary.habitCoaching.prescription).toBeDefined()
  expect(summary.habitCoaching.dailySummary).toBeDefined()
}

describe('HabitPlatformSummary engine contracts', () => {
  it('aim orchestration exposes all four deterministic engine results', () => {
    const habitId = 'aim-habit-1'
    const logs: LogDisplayRecord[] = [
      {
        logId: '1',
        date: '2026-06-08',
        performedAt: '2026-06-08T12:00:00.000Z',
        loggedAt: null,
        sessionTimestamp: null,
        scenarioId: null,
        scenarioName: 'Smooth Tracking',
        source: 'kovaaks',
        isImported: true,
        accuracy: 90,
        score: 8000,
        kills: null,
        misses: null,
      },
      {
        logId: '2',
        date: '2026-06-09',
        performedAt: '2026-06-09T12:00:00.000Z',
        loggedAt: null,
        sessionTimestamp: null,
        scenarioId: null,
        scenarioName: 'Smooth Tracking',
        source: 'kovaaks',
        isImported: true,
        accuracy: 88,
        score: 7500,
        kills: null,
        misses: null,
      },
    ]

    const habitConsistency = evaluateAimTrainingConsistency({
      habitId,
      logs,
      referenceDate: REFERENCE_DATE,
    })

    const sessions = logs.map((log) =>
      buildSessionRecord({
        logId: log.logId,
        date: log.date,
        sessionTimestamp: log.performedAt,
        scenarioId: log.logId,
        scenarioName: log.scenarioName ?? 'Smooth Tracking',
        source: log.source,
        metrics: [
          {
            metricId: 'score',
            metricName: 'Score',
            unit: null,
            direction: 'higher_better',
            value: log.score ?? 0,
          },
        ],
      })
    )

    const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
    const habitPerformance = evaluateAimTrainingPerformance({
      habitId,
      sessions,
      trendSummaries: computeTrendSummaries(sessions),
      categoryTrendSummaries,
      referenceDate: REFERENCE_DATE,
    })

    const habitHealth = evaluateAimTrainingHealth({
      habitId,
      logs,
      habitCreatedAt: '2026-01-01',
      referenceDate: REFERENCE_DATE,
      habitConsistency,
    })

    const habitSkill = evaluateAimTrainingSkill({
      habitId,
      sessions,
      habitPerformance,
      categoryTrendSummaries,
      referenceDate: REFERENCE_DATE,
    })
    const trainingIntent = evaluateAimTrainingIntent({
      habitId,
      referenceDate: REFERENCE_DATE,
    })
    const habitReadiness = evaluateAimTrainingReadiness({
      habitId,
      referenceDate: REFERENCE_DATE,
      trainingIntent,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
      sessions,
    })
    const habitCoaching = evaluateAimTrainingCoaching({
      habitId,
      referenceDate: REFERENCE_DATE,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
      trainingIntent,
      readiness: habitReadiness,
      categoryTrendSummaries,
      logs,
      sessions,
    })

    assertEngineContracts({
      habitId,
      archetypeId: 'aim_training',
      habitConsistency,
      habitHealth,
      habitPerformance,
      habitSkill,
      trainingIntent,
      habitReadiness,
      habitCoaching,
    })
  })

  it('learning orchestration exposes all four engine fields', () => {
    const habitId = 'learning-habit-1'
    const sessions = [
      {
        id: '1',
        habitId,
        date: '2026-06-08',
        durationMinutes: 45,
        lessonCompleted: true,
        topic: 'Python',
        createdAt: null,
      },
      {
        id: '2',
        habitId,
        date: '2026-06-09',
        durationMinutes: 60,
        lessonCompleted: true,
        topic: 'Algorithms',
        createdAt: null,
      },
    ]

    const habitConsistency = evaluateLearningConsistency({
      habitId,
      sessions,
      referenceDate: REFERENCE_DATE,
    })
    const habitPerformance = evaluateLearningPerformance({
      habitId,
      sessions,
      weeklyStudyGoalMinutes: 300,
      referenceDate: REFERENCE_DATE,
    })
    const habitHealth = evaluateLearningHealth({
      habitId,
      sessions,
      habitCreatedAt: '2026-01-01',
      referenceDate: REFERENCE_DATE,
      habitConsistency,
    })
    const habitSkill = emptySkillResult({
      habitId,
      archetypeId: 'learning',
      referenceDate: REFERENCE_DATE,
    })
    const trainingIntent = evaluateLearningTrainingIntent({
      habitId,
      referenceDate: REFERENCE_DATE,
    })
    const habitReadiness = evaluateLearningReadiness({
      habitId,
      referenceDate: REFERENCE_DATE,
      trainingIntent,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
    })
    const habitCoaching = evaluateLearningCoaching({
      habitId,
      referenceDate: REFERENCE_DATE,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
      trainingIntent,
      readiness: habitReadiness,
    })

    assertEngineContracts({
      habitId,
      archetypeId: 'learning',
      habitConsistency,
      habitHealth,
      habitPerformance,
      habitSkill,
      trainingIntent,
      habitReadiness,
      habitCoaching,
    })
  })

  it('water orchestration exposes all four engine fields', () => {
    const habitId = 'water-habit-1'
    const entries = [
      { id: '1', habitId, date: '2026-06-08', amountOz: 64, createdAt: null },
      { id: '2', habitId, date: '2026-06-09', amountOz: 70, createdAt: null },
      { id: '3', habitId, date: '2026-06-10', amountOz: 32, createdAt: null },
    ]
    const dailyGoalOz = 64

    const habitConsistency = evaluateWaterIntakeConsistency({
      habitId,
      entries,
      dailyGoalOz,
      referenceDate: REFERENCE_DATE,
    })
    const habitPerformance = evaluateWaterIntakePerformance({
      habitId,
      entries,
      dailyGoalOz,
      referenceDate: REFERENCE_DATE,
    })
    const habitHealth = evaluateWaterIntakeHealth({
      habitId,
      entries,
      dailyGoalOz,
      habitCreatedAt: '2026-01-01',
      referenceDate: REFERENCE_DATE,
      habitConsistency,
    })
    const habitSkill = emptySkillResult({
      habitId,
      archetypeId: 'water_intake',
      referenceDate: REFERENCE_DATE,
    })
    const trainingIntent = evaluateWaterIntakeTrainingIntent({
      habitId,
      referenceDate: REFERENCE_DATE,
    })
    const habitReadiness = evaluateWaterIntakeReadiness({
      habitId,
      referenceDate: REFERENCE_DATE,
      trainingIntent,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
    })
    const habitCoaching = evaluateWaterIntakeCoaching({
      habitId,
      referenceDate: REFERENCE_DATE,
      consistency: habitConsistency,
      health: habitHealth,
      performance: habitPerformance,
      skill: habitSkill,
      trainingIntent,
      readiness: habitReadiness,
    })

    assertEngineContracts({
      habitId,
      archetypeId: 'water_intake',
      habitConsistency,
      habitHealth,
      habitPerformance,
      habitSkill,
      trainingIntent,
      habitReadiness,
      habitCoaching,
    })
  })

  it('health consumes habitConsistency without changing the health score', () => {
    const habitId = 'aim-habit-2'
    const logs: LogDisplayRecord[] = [
      {
        logId: '1',
        date: '2026-06-08',
        performedAt: '2026-06-08T12:00:00.000Z',
        loggedAt: null,
        sessionTimestamp: null,
        scenarioId: null,
        scenarioName: 'Drill',
        source: 'kovaaks',
        isImported: true,
        accuracy: 90,
        score: 8000,
        kills: null,
        misses: null,
      },
    ]

    const habitConsistency = evaluateAimTrainingConsistency({
      habitId,
      logs,
      referenceDate: REFERENCE_DATE,
    })

    const withContract = evaluateAimTrainingHealth({
      habitId,
      logs,
      habitCreatedAt: '2026-01-01',
      referenceDate: REFERENCE_DATE,
      habitConsistency,
    })

    const withoutContract = evaluateAimTrainingHealth({
      habitId,
      logs,
      habitCreatedAt: '2026-01-01',
      referenceDate: REFERENCE_DATE,
    })

    expect(withContract).toEqual(withoutContract)
  })
})
