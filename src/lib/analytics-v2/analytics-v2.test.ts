import { describe, expect, it } from 'vitest'

import type { SessionRecord } from '@/lib/analytics/types'
import { buildSessionRecord } from '@/lib/analytics/test-fixtures'

import {
  attributeScenario,
  buildCategoryStatistics,
  computeSampleConfidence,
  computeSkillRating,
  isNormalizedWeightMap,
  SCENARIO_CATEGORY_WEIGHTS,
} from './index'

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
      { metricId: 'score', metricName: 'Score', unit: null, direction: 'higher_better', value: score },
    ],
  })
}

describe('weighted category attribution engine', () => {
  it('returns single-category weights for a curated scenario', () => {
    const attribution = attributeScenario('Smooth Tracking')
    expect(attribution.source).toBe('config')
    expect(attribution.weights).toEqual({ tracking: 1 })
  })

  it('splits a multi-skill scenario into fractional weights that sum to 1', () => {
    const attribution = attributeScenario('Movement Tracking')
    expect(attribution.source).toBe('config')
    expect(isNormalizedWeightMap(attribution.weights)).toBe(true)
    expect(attribution.weights.movement).toBeCloseTo(0.5)
    expect(attribution.weights.tracking).toBeCloseTo(0.5)
  })

  it('uses the keyword classifier for non-curated but recognizable scenarios', () => {
    // Not in the curated map, but the keyword classifier recognizes "flick".
    const attribution = attributeScenario('Zzz Custom Flick Drill 9000')
    expect(attribution.source).toBe('classifier')
    expect(attribution.weights).toEqual({ clicking: 1 })
  })

  it('falls back to Mixed 1.0 only for genuinely unknown scenarios', () => {
    const attribution = attributeScenario('Qqq Zzz Nonsense 9000')
    expect(attribution.source).toBe('fallback')
    expect(attribution.weights).toEqual({ mixed: 1 })
  })

  it('falls back for empty/missing scenario names', () => {
    expect(attributeScenario(null).weights).toEqual({ mixed: 1 })
    expect(attributeScenario('').weights).toEqual({ mixed: 1 })
  })

  it('every configured weight map is normalized to 1.0', () => {
    for (const [key, weights] of Object.entries(SCENARIO_CATEGORY_WEIGHTS)) {
      expect(isNormalizedWeightMap(weights), `weights for "${key}" must sum to 1`).toBe(true)
    }
  })
})

describe('skill rating engine', () => {
  it('ramps sample confidence linearly to saturation', () => {
    expect(computeSampleConfidence(0)).toBe(0)
    expect(computeSampleConfidence(7.5)).toBeCloseTo(50)
    expect(computeSampleConfidence(15)).toBe(100)
    expect(computeSampleConfidence(30)).toBe(100)
  })

  it('blends 75% historical + 25% current form, scaled by reliability', () => {
    const rating = computeSkillRating({
      historicalPercent: 80,
      currentFormPercent: 60,
      weightedSessions: 15,
    })
    // performance = 80*0.75 + 60*0.25 = 75; reliability = 0.4 + 0.6*1 = 1.0 → 75
    expect(rating?.score).toBeCloseTo(75)
    expect(rating?.confidence).toBe(100)
    expect(rating?.components).toEqual({ historical: 80, currentForm: 60, confidence: 100 })
  })

  it('scales a thinly-sampled category down toward the reliability floor', () => {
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
    // Same performance, but low volume must rank clearly lower.
    expect(thinlySampled!.score).toBeLessThan(wellSampled!.score)
    expect(wellSampled?.score).toBeCloseTo(90)
  })

  it('returns null when no performance components exist', () => {
    expect(
      computeSkillRating({ historicalPercent: null, currentFormPercent: null, weightedSessions: 5 })
    ).toBeNull()
  })

  it('degrades gracefully when only one performance component exists', () => {
    const rating = computeSkillRating({
      historicalPercent: null,
      currentFormPercent: 60,
      weightedSessions: 0,
    })
    // currentForm stands in for historical; confidence 0.
    expect(rating?.components.historical).toBe(60)
    expect(rating?.components.currentForm).toBe(60)
    expect(rating?.components.confidence).toBe(0)
  })
})

describe('category statistics engine', () => {
  const sessions: SessionRecord[] = [
    session('a', 'Smooth Tracking', '2026-06-01', 90),
    session('b', 'Smooth Tracking', '2026-06-05', 100),
    session('c', 'Movement Tracking', '2026-06-08', 80), // tracking 0.5 + movement 0.5
    session('d', 'Some Brand New Scenario 9000', '2026-06-09', 50), // mixed 1.0
  ]

  it('distributes weighted sessions across attributed categories', () => {
    const stats = buildCategoryStatistics(sessions, { referenceDate: '2026-06-10' })
    const tracking = stats.find((s) => s.category === 'tracking')

    // Smooth Tracking (1 + 1) + Movement Tracking (0.5) = 2.5 weighted sessions.
    expect(tracking?.weightedSessions).toBeCloseTo(2.5)
    // Weighted avg = (90 + 100 + 0.5*80) / 2.5 = 230 / 2.5 = 92.
    expect(tracking?.weightedAverage).toBeCloseTo(92)
    expect(tracking?.bestValue).toBe(100)
    // 3 distinct sessions contributed weight.
    expect(tracking?.sampleCount).toBe(3)
    expect(tracking?.skillRating).not.toBeNull()
  })

  it('keeps real categories for known scenarios and excludes mixed from skill records', () => {
    const stats = buildCategoryStatistics(sessions, { referenceDate: '2026-06-10' })
    const categories = stats.map((s) => s.category)
    expect(categories).toContain('tracking')
    expect(categories).toContain('movement')
    expect(categories).not.toContain('mixed')
  })

  it('produces a 0..100 skill rating gated by sample volume', () => {
    const stats = buildCategoryStatistics(sessions, { referenceDate: '2026-06-10' })
    const tracking = stats.find((s) => s.category === 'tracking')
    // performance = 92 (historical 92, currentForm 92); confidence 2.5/15*100≈16.67
    // reliability = 0.4 + 0.6*0.1667 = 0.5 → 92 * 0.5 = 46
    expect(tracking?.skillRating?.score).toBeCloseTo(46, 0)
  })
})
