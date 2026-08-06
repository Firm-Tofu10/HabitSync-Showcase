/**
 * Health 2.0 — Surface Agreement Verification
 *
 * Guards: presentation surfaces must consume habitHealth / sharedPresentation
 * without re-deriving Health scores. Same Platform Summary → same health/streak/readiness.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import { presentHabitReadinessProfile } from '@/lib/archetypes/overview-presentation'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  buildSharedHabitPresentation,
  withSharedHabitPresentation,
} from '@/lib/archetypes/shared-habit-presentation'
import { evaluateAimTrainingConsistency } from '@/lib/consistency'
import { evaluateAimTrainingHealth } from '@/lib/health'
import { toArchetypeHealthScore } from '@/lib/health/legacy-score'
import { evaluateAimTrainingPerformance } from '@/lib/performance'
import { resolveDashboardStreakBadge } from '@/lib/presentation/dashboard-habit-card'
import { evaluateAimTrainingReadiness } from '@/lib/readiness'
import { evaluateAimTrainingSkill } from '@/lib/skill'
import { evaluateAimTrainingIntent } from '@/lib/training-intent'

const root = process.cwd()
const REFERENCE_DATE = '2026-06-10'

function readSrc(relativePath: string) {
  return readFileSync(resolve(root, relativePath), 'utf8')
}

const healthDisplaySurfaces = [
  'src/components/dashboard/DashboardHabitCard.tsx',
  'src/components/dashboard/DashboardCompactHabitCard.tsx',
  'src/components/water-intake/WaterIntakeOverviewView.tsx',
  'src/components/sleep/SleepOverviewView.tsx',
  'src/components/learning/LearningOverviewView.tsx',
  'src/components/checkoff/CustomHabitOverviewView.tsx',
  'src/app/habit/[habitId]/overview/page.tsx',
] as const

function buildAimSurfaceAgreementFixture() {
  const habitId = 'aim-surface-agreement'
  const logs: LogDisplayRecord[] = [
    {
      logId: '1',
      habitId,
      date: '2026-06-08',
      performedAt: '2026-06-08T18:00:00.000Z',
      loggedAt: null,
      scenarioName: 'Smooth Tracking',
      source: 'import',
      score: 40_000,
    },
    {
      logId: '2',
      habitId,
      date: '2026-06-09',
      performedAt: '2026-06-09T18:00:00.000Z',
      loggedAt: null,
      scenarioName: 'Smooth Tracking',
      source: 'import',
      score: 42_000,
    },
    {
      logId: '3',
      habitId,
      date: '2026-06-10',
      performedAt: '2026-06-10T18:00:00.000Z',
      loggedAt: null,
      scenarioName: 'Smooth Tracking',
      source: 'import',
      score: 44_000,
    },
  ]

  const habitConsistency = evaluateAimTrainingConsistency({
    habitId,
    logs,
    referenceDate: REFERENCE_DATE,
  })

  const sessions = logs.map((log) =>
    buildSessionRecord({
      sessionId: log.logId,
      habitId,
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

  const health = toArchetypeHealthScore(habitHealth)
  const summary = withSharedHabitPresentation({
    habitId,
    habitName: 'Aim Surface Agreement',
    archetypeId: 'aim_training' as const,
    archetypeName: 'Aim Training',
    habitHealth,
    habitConsistency,
    habitReadiness,
    habitPerformance,
    habitSkill,
    trainingIntent,
    habitCoaching: {} as HabitPlatformSummary['habitCoaching'],
    health,
    coaching: {
      archetypeId: 'aim_training',
      primarySummary: 'Keep training.',
      stateLabel: 'Stable',
      win: '',
      concern: '',
      focus: 'Complete today.',
      wins: [],
      concerns: [],
    },
    currentFormLabel: 'Stable',
    currentFormDescription: 'Steady',
    activitySummary: {
      archetypeId: 'aim_training',
      title: 'Activity',
      metrics: [],
      weekCount: 2,
      currentStreak: habitConsistency.currentStreak,
    },
  })

  return { habitHealth, habitConsistency, habitReadiness, health, summary }
}

describe('Health surface agreement — display consumers', () => {
  it('Dashboard and Overview health/streak UIs read sharedPresentation (not raw engine recompute)', () => {
    for (const path of healthDisplaySurfaces) {
      const source = readSrc(path)
      expect(source, path).toContain('sharedPresentation')
      expect(source, path).not.toMatch(/evaluateHabitHealth\s*\(/)
      expect(source, path).not.toMatch(/evaluateAimTrainingHealth\s*\(/)
      expect(source, path).not.toMatch(/toArchetypeHealthScore\s*\(/)
    }
  })

  it('portfolio average uses habitHealth.healthScore', () => {
    const source = readSrc('src/components/dashboard/GlobalDashboardView.tsx')
    expect(source).toContain('habitHealth.healthScore')
    expect(source).not.toMatch(/item\.health\.overallScore/)
  })

  it('shared presentation binds healthScore to habitHealth.healthScore', () => {
    const source = readSrc('src/lib/archetypes/shared-habit-presentation.ts')
    expect(source).toMatch(/healthScore\s*=\s*input\.habitHealth\.healthScore/)
    expect(source).not.toMatch(/healthScore:\s*input\.health\.overallScore/)
  })
})

describe('Health surface agreement — canonical Platform Summary equality', () => {
  it('sharedPresentation health matches habitHealth; legacy projection matches; readiness adapters agree', () => {
    const { habitHealth, habitConsistency, habitReadiness, health, summary } =
      buildAimSurfaceAgreementFixture()

    expect(health.overallScore).toBe(habitHealth.healthScore)
    expect(summary.sharedPresentation.healthScore).toBe(habitHealth.healthScore)
    expect(summary.sharedPresentation.healthScore).toBe(summary.health.overallScore)
    expect(summary.sharedPresentation.healthStateLabel.length).toBeGreaterThan(0)

    expect(summary.sharedPresentation.readinessScore).toBe(habitReadiness.readinessScore)
    const readinessProfile = presentHabitReadinessProfile(habitReadiness)
    expect(readinessProfile.score).toBe(summary.sharedPresentation.readinessScore)
    expect(readinessProfile.state).toBe(habitReadiness.readinessState)

    const streakBadge = resolveDashboardStreakBadge(summary)
    expect(streakBadge.label).toBe(summary.sharedPresentation.streak.compactLabel)
    expect(summary.sharedPresentation.streak).toEqual(
      buildSharedHabitPresentation(summary).streak
    )

    // Consistency rates drive shared consistency label
    expect(summary.sharedPresentation.consistencyRatePercent).toBe(
      Math.round(habitConsistency.attendanceRate30d * 100)
    )
  })
})
