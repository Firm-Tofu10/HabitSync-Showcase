import { describe, expect, it } from 'vitest'

import {
  clampHealthScore,
  computeOverallHealthScore,
  evaluateAimTrainingHealth,
  evaluateLearningHealth,
  evaluateWaterIntakeHealth,
  toArchetypeHealthScore,
} from '@/lib/health'
import { FUTURE_ARCHETYPE_HEALTH_MAPPINGS } from './future-health-mappings'
import {
  mapAimCoachingToShared,
  mapLearningCoachingToShared,
  mapWaterCoachingToShared,
  toSharedCoachingSummary,
} from './shared-coaching'

describe('health engine (spec-compliant)', () => {
  it('clamps legacy dimension helpers', () => {
    expect(clampHealthScore(150)).toBe(100)
    expect(clampHealthScore(-5)).toBe(0)

    const overall = computeOverallHealthScore({
      consistency: 80,
      momentum: 60,
      followThrough: 70,
      volume: 90,
      recovery: 50,
    })
    expect(overall).toBe(70)
  })

  it('evaluates water health from logging dates only', () => {
    const habitHealth = evaluateWaterIntakeHealth({
      habitId: 'water-1',
      dailyGoalOz: 64,
      habitCreatedAt: '2026-01-01',
      referenceDate: '2026-06-10',
      entries: [
        { id: '1', habitId: 'water-1', date: '2026-06-08', amountOz: 48, createdAt: null },
        { id: '2', habitId: 'water-1', date: '2026-06-09', amountOz: 70, createdAt: null },
        { id: '3', habitId: 'water-1', date: '2026-06-10', amountOz: 32, createdAt: null },
      ],
    })

    const health = toArchetypeHealthScore(habitHealth)
    expect(health.overallScore).toBe(habitHealth.healthScore)
    expect(health.overallScore).toBeGreaterThan(0)
    expect(health.overallScore).toBeLessThanOrEqual(100)
    expect(health.followThrough).toBeGreaterThan(0)
  })

  it('evaluates learning health from study-day attendance', () => {
    const habitHealth = evaluateLearningHealth({
      habitId: 'learning-1',
      habitCreatedAt: '2026-01-01',
      referenceDate: '2026-06-10',
      sessions: [
        {
          id: '1',
          habitId: 'learning-1',
          date: '2026-06-08',
          durationMinutes: 45,
          lessonCompleted: true,
          topic: 'Python',
          createdAt: null,
        },
        {
          id: '2',
          habitId: 'learning-1',
          date: '2026-06-09',
          durationMinutes: 60,
          lessonCompleted: true,
          topic: 'Algorithms',
          createdAt: null,
        },
      ],
    })

    const health = toArchetypeHealthScore(habitHealth)
    expect(health.consistency).toBeGreaterThan(0)
    expect(health.volume).toBeGreaterThan(0)
    expect(habitHealth.engineVersion).toBe('health-v2')
  })

  it('evaluates aim health without performance or coaching inputs', () => {
    const habitHealth = evaluateAimTrainingHealth({
      habitId: 'aim-1',
      habitCreatedAt: '2026-01-01',
      referenceDate: '2026-06-04',
      logs: [
        {
          logId: '1',
          date: '2026-06-01',
          performedAt: '2026-06-01T12:00:00.000Z',
          loggedAt: null,
          sessionTimestamp: null,
          scenarioId: null,
          scenarioName: 'Tile Frenzy',
          source: 'kovaaks',
          isImported: true,
          accuracy: 90,
          score: 8000,
          kills: null,
          misses: null,
        },
        {
          logId: '2',
          date: '2026-06-02',
          performedAt: '2026-06-02T12:00:00.000Z',
          loggedAt: null,
          sessionTimestamp: null,
          scenarioId: null,
          scenarioName: 'Tile Frenzy',
          source: 'kovaaks',
          isImported: true,
          accuracy: 88,
          score: 7500,
          kills: null,
          misses: null,
        },
        {
          logId: '3',
          date: '2026-06-03',
          performedAt: '2026-06-03T12:00:00.000Z',
          loggedAt: null,
          sessionTimestamp: null,
          scenarioId: null,
          scenarioName: 'Tile Frenzy',
          source: 'kovaaks',
          isImported: true,
          accuracy: 92,
          score: 8200,
          kills: null,
          misses: null,
        },
      ],
    })

    const health = toArchetypeHealthScore(habitHealth)
    expect(health.consistency).toBeGreaterThan(0)
    expect(health.recovery).toBeGreaterThan(0)
    expect(health.overallScore).toBe(habitHealth.healthScore)
  })
})

describe('shared coaching abstraction', () => {
  it('maps water coaching into win/concern/focus', () => {
    const shared = mapWaterCoachingToShared({
      state: 'BELOW_TARGET',
      stateLabel: 'Below Target',
      summary: 'Today is behind goal.',
      insights: [
        {
          id: '1',
          type: 'missed_goal',
          title: 'Missed goal',
          message: 'Only 40% of goal logged.',
          priority: 'high',
        },
      ],
      todayIntakeOz: 24,
      dailyGoalOz: 64,
      goalCompletionPercent: 38,
      currentStreak: 0,
      loggingStreak: 0,
    })

    expect(shared.win).toBeTruthy()
    expect(shared.concern).toContain('40%')
    expect(shared.focus).toContain('80%')
    expect(shared.archetypeId).toBe('water_intake')
  })

  it('maps learning coaching fields directly', () => {
    const shared = mapLearningCoachingToShared({
      primarySummary: 'Good momentum.',
      state: 'BUILDING_MOMENTUM',
      stateLabel: 'Building Momentum',
      wins: ['45 min Python session'],
      concerns: ['Quiz scores flat'],
      suggestedFocus: 'Review functions module.',
      insights: [],
    })

    expect(shared.win).toBe('45 min Python session')
    expect(shared.concern).toBe('Quiz scores flat')
    expect(shared.focus).toBe('Review functions module.')
  })

  it('maps aim daily summary into shared coaching', () => {
    const shared = mapAimCoachingToShared(
      {
        date: '2026-06-04',
        primarySummary: 'Focus clicking weaknesses.',
        todaysWins: ['Tracking improved'],
        todaysConcerns: ['Clicking volume low'],
        recommendedFocus: 'Run 2 clicking blocks.',
        notableImprovements: [],
        notableRegressions: [],
      },
      'Off Pace'
    )

    expect(shared.win).toBe('Tracking improved')
    expect(shared.focus).toBe('Run 2 clicking blocks.')
    expect(shared.stateLabel).toBe('Off Pace')
  })

  it('normalizes via toSharedCoachingSummary router', () => {
    const shared = toSharedCoachingSummary('learning', {
      primarySummary: 'Test',
      state: 'CONSISTENT',
      stateLabel: 'Consistent',
      wins: ['Win'],
      concerns: [],
      suggestedFocus: 'Focus',
      insights: [],
    })

    expect(shared.archetypeId).toBe('learning')
    expect(shared.wins).toEqual(['Win'])
  })
})

describe('future archetype health mappings', () => {
  it('documents dimension mappings for planned archetypes', () => {
    const running = FUTURE_ARCHETYPE_HEALTH_MAPPINGS.find(
      (entry) => entry.name === 'Running'
    )
    expect(running?.dimensionMappings.consistency).toContain('Runs per week')
    expect(FUTURE_ARCHETYPE_HEALTH_MAPPINGS.length).toBeGreaterThanOrEqual(5)
  })
})
