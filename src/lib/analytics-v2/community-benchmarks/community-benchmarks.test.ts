import { describe, expect, it } from 'vitest'

import {
  compareToBenchmark,
  estimatePercentile,
  getMockBenchmark,
  MOCK_COMMUNITY_BENCHMARKS,
  RATING_BAND_ORDER,
  resolveBenchmark,
  resolveRatingBand,
} from './index'
import type { CommunityBenchmark } from './types'

const benchmark: CommunityBenchmark = {
  archetypeId: 'aim_training',
  category: 'clicking',
  scale: 'skill_rating_0_100',
  populationAverage: 52,
  median: 50,
  top25: 66,
  top10: 80,
  elite: 92,
  goalProfiles: [
    { id: 'voltaic_diamond', label: 'Voltaic Diamond', targetValue: 82 },
  ],
  sampleSize: 1000,
  lastUpdated: '2026-01-01',
  source: 'mock',
}

describe('mock benchmark dataset', () => {
  it('provides a benchmark for each core aim category', () => {
    for (const category of ['clicking', 'tracking', 'switching', 'movement']) {
      expect(getMockBenchmark('aim_training', category)).toBeDefined()
    }
  })

  it('returns undefined for unknown archetype/category', () => {
    expect(getMockBenchmark('aim_training', 'nonsense')).toBeUndefined()
    expect(getMockBenchmark('running', 'clicking')).toBeUndefined()
  })

  it('keeps every benchmark threshold monotonic and goal profiles present', () => {
    for (const bm of MOCK_COMMUNITY_BENCHMARKS) {
      expect(bm.median).toBeLessThan(bm.top25)
      expect(bm.top25).toBeLessThan(bm.top10)
      expect(bm.top10).toBeLessThan(bm.elite)
      expect(bm.goalProfiles.length).toBeGreaterThan(0)
    }
  })
})

describe('resolveRatingBand', () => {
  it('maps ratings to bands using the benchmark thresholds', () => {
    expect(resolveRatingBand(40, benchmark)).toBe('below_average')
    expect(resolveRatingBand(50, benchmark)).toBe('average')
    expect(resolveRatingBand(66, benchmark)).toBe('above_average')
    expect(resolveRatingBand(80, benchmark)).toBe('advanced')
    expect(resolveRatingBand(95, benchmark)).toBe('elite')
  })

  it('orders bands weakest to strongest', () => {
    expect(RATING_BAND_ORDER[0]).toBe('below_average')
    expect(RATING_BAND_ORDER[RATING_BAND_ORDER.length - 1]).toBe('elite')
  })
})

describe('estimatePercentile', () => {
  it('anchors known thresholds to their configured percentiles', () => {
    expect(estimatePercentile(benchmark.median, benchmark)).toBeCloseTo(50)
    expect(estimatePercentile(benchmark.top25, benchmark)).toBeCloseTo(75)
    expect(estimatePercentile(benchmark.top10, benchmark)).toBeCloseTo(90)
    expect(estimatePercentile(benchmark.elite, benchmark)).toBeCloseTo(99)
  })

  it('is monotonically non-decreasing across the rating range', () => {
    let previous = -1
    for (let rating = 0; rating <= 100; rating += 5) {
      const pct = estimatePercentile(rating, benchmark)
      expect(pct).toBeGreaterThanOrEqual(previous)
      expect(pct).toBeGreaterThanOrEqual(0)
      expect(pct).toBeLessThanOrEqual(100)
      previous = pct
    }
  })

  it('interpolates between anchors', () => {
    // Halfway between median(50→50th) and top25(66→75th).
    const midRating = (benchmark.median + benchmark.top25) / 2
    expect(estimatePercentile(midRating, benchmark)).toBeCloseTo(62.5)
  })
})

describe('compareToBenchmark', () => {
  it('produces a full comparison including goal difference', () => {
    const comparison = compareToBenchmark({
      archetypeId: 'aim_training',
      category: 'clicking',
      rating: 70,
      benchmark,
      goalProfileId: 'voltaic_diamond',
    })

    expect(comparison).not.toBeNull()
    expect(comparison?.differenceFromAverage).toBeCloseTo(70 - 52)
    expect(comparison?.ratingBand).toBe('above_average')
    expect(comparison?.goalValue).toBe(82)
    expect(comparison?.differenceFromGoal).toBeCloseTo(70 - 82)
    expect(comparison?.sampleSize).toBe(1000)
  })

  it('omits goal fields when no goal profile is requested', () => {
    const comparison = compareToBenchmark({
      archetypeId: 'aim_training',
      category: 'clicking',
      rating: 70,
      benchmark,
    })
    expect(comparison?.goalValue).toBeUndefined()
    expect(comparison?.differenceFromGoal).toBeUndefined()
  })

  it('returns null when no benchmark is available (graceful degradation)', () => {
    const comparison = compareToBenchmark({
      archetypeId: 'running',
      category: 'unknown',
      rating: 70,
    })
    expect(comparison).toBeNull()
  })

  it('resolves benchmarks through the default mock provider', () => {
    expect(resolveBenchmark('aim_training', 'tracking')).toBeDefined()
  })
})
