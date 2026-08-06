import { describe, expect, it } from 'vitest'

import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { SessionRecord } from '@/lib/analytics/types'
import { evaluateAimTrainingPerformance } from '@/lib/performance'

import { evaluateAimTrainingSkill } from './adapters/aim'
import { attributeScenario, isNormalizedWeightMap, SCENARIO_CATEGORY_WEIGHTS } from './attribution'
import {
  aggregateCapabilityFromEvents,
  sessionsToCapabilityEvents,
} from './aggregate'
import {
  computeSampleConfidence,
  computeSkillRating,
  SKILL_RATING_WEIGHTS,
} from './rating'
import { evaluateSkill, emptySkillResult } from './evaluate'
import { SKILL_ENGINE_VERSION } from './types'

function session(
  logId: string,
  scenarioName: string,
  date: string,
  score: number
): SessionRecord {
  return buildSessionRecord({
    logId,
    date,
    sessionTimestamp: `${date}T12:00:00Z`,
    scenarioId: logId,
    scenarioName,
    source: 'test',
    metrics: [
      {
        metricId: 'score',
        metricName: 'Score',
        unit: null,
        direction: 'higher_better',
        value: score,
      },
    ],
  })
}

describe('weighted category attribution', () => {
  it('returns single-category weights for a curated scenario', () => {
    const attribution = attributeScenario('Smooth Tracking')
    expect(attribution.source).toBe('config')
    expect(attribution.weights).toEqual({ tracking: 1 })
  })

  it('splits a multi-skill scenario into fractional weights that sum to 1', () => {
    const attribution = attributeScenario('Movement Tracking')
    expect(isNormalizedWeightMap(attribution.weights)).toBe(true)
    expect(attribution.weights.tracking).toBeCloseTo(0.5)
  })
})

describe('computeSkillRating', () => {
  it('blends 75% historical + 25% current form, scaled by reliability', () => {
    const rating = computeSkillRating({
      historicalPercent: 80,
      currentFormPercent: 60,
      weightedSessions: 15,
    })
    expect(rating?.score).toBeCloseTo(75)
    expect(rating?.confidence).toBe(100)
  })

  it('scales thinly-sampled categories toward the reliability floor', () => {
    const wellSampled = computeSkillRating({
      historicalPercent: 90,
      currentFormPercent: 90,
      weightedSessions: 15,
    })
    const thinlySampled = computeSkillRating({
      historicalPercent: 90,
      currentFormPercent: 90,
      weightedSessions: 1,
    })
    expect(thinlySampled!.score).toBeLessThan(wellSampled!.score)
  })

  it('returns null when no performance components exist', () => {
    expect(
      computeSkillRating({
        historicalPercent: null,
        currentFormPercent: null,
        weightedSessions: 5,
      })
    ).toBeNull()
  })
})

describe('evaluateAimTrainingSkill', () => {
  const sessions: SessionRecord[] = [
    session('a', 'Smooth Tracking', '2026-06-01', 90),
    session('b', 'Smooth Tracking', '2026-06-05', 100),
    session('c', 'Movement Tracking', '2026-06-08', 80),
    session('d', 'Some Brand New Scenario 9000', '2026-06-09', 50),
  ]

  function evaluateFixture(referenceDate = '2026-06-10') {
    const trendSummaries = computeTrendSummaries(sessions)
    const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
    const habitPerformance = evaluateAimTrainingPerformance({
      habitId: 'habit-1',
      sessions,
      trendSummaries,
      categoryTrendSummaries,
      referenceDate,
    })
    return evaluateAimTrainingSkill({
      habitId: 'habit-1',
      sessions,
      habitPerformance,
      categoryTrendSummaries,
      referenceDate,
    })
  }

  it('returns skill-v1 contract with weighted category attribution', () => {
    const result = evaluateFixture()
    expect(result.engineVersion).toBe(SKILL_ENGINE_VERSION)
    const tracking = result.records.find((record) => record.category === 'tracking')
    expect(tracking?.weightedSessions).toBeCloseTo(2.5)
    expect(tracking?.weightedAverage).toBeCloseTo(92)
    expect(tracking?.bestValue).toBe(100)
    expect(tracking?.skillRating).not.toBeNull()
  })

  it('consumes PerformanceResult for current form percent', () => {
    const result = evaluateFixture()
    const tracking = result.records.find((record) => record.category === 'tracking')
    expect(tracking?.currentFormPercent).not.toBeNull()
    expect(tracking?.historicalPercent).toBeCloseTo(92)
  })

  it('gates rating by sample volume', () => {
    const result = evaluateFixture()
    const tracking = result.records.find((record) => record.category === 'tracking')
    expect(tracking?.skillRating).toBeCloseTo(46, 0)
  })

  it('handles sparse history with low confidence', () => {
    const sparse = evaluateAimTrainingSkill({
      habitId: 'habit-1',
      sessions: [session('one', 'Smooth Tracking', '2026-06-01', 80)],
      habitPerformance: evaluateAimTrainingPerformance({
        habitId: 'habit-1',
        sessions: [session('one', 'Smooth Tracking', '2026-06-01', 80)],
        trendSummaries: computeTrendSummaries([
          session('one', 'Smooth Tracking', '2026-06-01', 80),
        ]),
        categoryTrendSummaries: computeCategoryTrendSummaries([
          session('one', 'Smooth Tracking', '2026-06-01', 80),
        ]),
        referenceDate: '2026-06-10',
      }),
      referenceDate: '2026-06-10',
    })
    expect(sparse.confidence).toBeLessThan(50)
  })

  it('detects novice progression with improving weighted average', () => {
    const early = [session('1', 'Smooth Tracking', '2026-06-01', 60)]
    const later = [
      ...early,
      session('2', 'Smooth Tracking', '2026-06-05', 80),
      session('3', 'Smooth Tracking', '2026-06-08', 90),
    ]
    const earlyResult = evaluateAimTrainingSkill({
      habitId: 'habit-1',
      sessions: early,
      habitPerformance: evaluateAimTrainingPerformance({
        habitId: 'habit-1',
        sessions: early,
        trendSummaries: computeTrendSummaries(early),
        categoryTrendSummaries: computeCategoryTrendSummaries(early),
        referenceDate: '2026-06-10',
      }),
      referenceDate: '2026-06-10',
    })
    const laterResult = evaluateAimTrainingSkill({
      habitId: 'habit-1',
      sessions: later,
      habitPerformance: evaluateAimTrainingPerformance({
        habitId: 'habit-1',
        sessions: later,
        trendSummaries: computeTrendSummaries(later),
        categoryTrendSummaries: computeCategoryTrendSummaries(later),
        referenceDate: '2026-06-10',
      }),
      referenceDate: '2026-06-10',
    })
    const earlyTracking = earlyResult.records.find((r) => r.category === 'tracking')
    const laterTracking = laterResult.records.find((r) => r.category === 'tracking')
    expect(laterTracking!.weightedAverage!).toBeGreaterThan(earlyTracking!.weightedAverage!)
    expect(laterTracking!.skillRating!).toBeGreaterThan(earlyTracking!.skillRating!)
  })

  it('preserves SKILL_RATING_WEIGHTS constants', () => {
    expect(SKILL_RATING_WEIGHTS.historical).toBe(0.75)
    expect(SKILL_RATING_WEIGHTS.currentForm).toBe(0.25)
  })
})

describe('evaluateSkill', () => {
  it('returns empty result for no capability events', () => {
    const result = emptySkillResult({
      habitId: 'habit-1',
      archetypeId: 'aim_training',
      referenceDate: '2026-06-10',
    })
    expect(result.records).toHaveLength(0)
    expect(result.dominantCategory).toBeNull()
  })

  it('ramps sample confidence linearly to saturation', () => {
    expect(computeSampleConfidence(0)).toBe(0)
    expect(computeSampleConfidence(7.5)).toBeCloseTo(50)
    expect(computeSampleConfidence(15)).toBe(100)
  })
})

describe('aggregateCapabilityFromEvents', () => {
  it('aggregates weighted historical capability from events', () => {
    const events = sessionsToCapabilityEvents([
      session('a', 'Smooth Tracking', '2026-06-01', 90),
      session('b', 'Smooth Tracking', '2026-06-05', 100),
    ])
    const aggregates = aggregateCapabilityFromEvents(events)
    const tracking = aggregates.find((aggregate) => aggregate.category === 'tracking')
    expect(tracking?.weightedAverage).toBeCloseTo(95)
    expect(tracking?.historicalPercent).toBeCloseTo(95)
  })
})
