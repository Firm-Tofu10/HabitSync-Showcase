import type { MetricDirection } from '@/lib/analytics/types'

/**
 * Community Benchmark Engine (Analytics Engine V2.5 — Foundation).
 *
 * A SECOND comparison layer. Where the Skill Rating engine compares a user only
 * against themselves (percent of their own ceiling), the benchmark engine
 * compares that rating against an external population.
 *
 * This is a foundation pass: it defines stable interfaces and consumes MOCK
 * datasets. It does NOT collect or invent real benchmark data. See
 * `docs/community-benchmark-engine.md`.
 */

/**
 * The scale that a benchmark's numeric fields are expressed on.
 *
 * Today everything is on the 0..100 Skill Rating scale so it can be compared
 * directly against `SkillRating.score`. `raw_metric` is reserved for a future
 * version that benchmarks native metric values (score, accuracy, ms, …).
 */
export type BenchmarkScale = 'skill_rating_0_100' | 'raw_metric'

/**
 * Qualitative band a user's rating falls into, relative to the population.
 * Boundaries are derived from the benchmark's own percentile thresholds, so
 * they are configurable purely by editing the dataset (no magic constants).
 */
export type RatingBand =
  | 'below_average'
  | 'average'
  | 'above_average'
  | 'advanced'
  | 'elite'

/**
 * A future training target (e.g. Voltaic Diamond, Faceit Level 10, Radiant).
 *
 * `targetValue` is on the benchmark's `scale`. Only a handful of mock profiles
 * exist today; the interface is intentionally open for real targets later.
 */
export interface BenchmarkGoalProfile {
  /** Stable id, e.g. 'voltaic_diamond'. */
  id: string
  /** Human label, e.g. 'Voltaic Diamond'. */
  label: string
  /** Target value on the benchmark's `scale`. */
  targetValue: number
  /** Optional grouping, e.g. 'voltaic' | 'faceit' | 'valorant'. */
  system?: string
  description?: string
}

/**
 * External population benchmark for ONE category of ONE archetype.
 *
 * The percentile anchors (`populationAverage`, `median`, `top25`, `top10`,
 * `elite`) describe where the population sits on `scale`. The engine is
 * archetype-agnostic: `category` and `archetypeId` are plain strings so any
 * archetype (aim, learning, water, …) can supply benchmarks.
 */
export interface CommunityBenchmark {
  archetypeId: string
  category: string

  /** What the numeric fields mean. Defaults conceptually to the rating scale. */
  scale: BenchmarkScale
  /** Optional metric metadata for future `raw_metric` benchmarks. */
  metricId?: string
  metricName?: string
  unit?: string | null
  /** Metric direction (only meaningful for `raw_metric` scale). */
  direction?: MetricDirection

  /** Population mean (used for `differenceFromAverage`). */
  populationAverage: number
  /** 50th percentile value. */
  median: number
  /** Value at/above which a user is in the top 25% (75th percentile). */
  top25: number
  /** Value at/above which a user is in the top 10% (90th percentile). */
  top10: number
  /** Value at/above which a user is considered elite (see percentile anchors). */
  elite: number

  goalProfiles: BenchmarkGoalProfile[]

  /** Number of samples the benchmark was derived from. */
  sampleSize: number
  /** ISO date the dataset was last refreshed. */
  lastUpdated: string
  /** Provenance, e.g. 'mock' | 'voltaic' | 'internal'. */
  source?: string
}

/**
 * Result of comparing a single category's rating against a benchmark.
 *
 * These are the optional fields the Skill Profile can surface. Every field is
 * derived from existing analytics + the benchmark dataset — nothing invented.
 */
export interface CategoryBenchmarkComparison {
  archetypeId: string
  category: string
  /** The user's rating that was compared (0..100 by default). */
  rating: number

  populationAverage: number
  /** rating − populationAverage (positive = above the population mean). */
  differenceFromAverage: number
  /** Estimated population percentile (0..100), interpolated across anchors. */
  estimatedPercentile: number
  ratingBand: RatingBand

  /** Present only when a goal profile was requested and found. */
  goalProfileId?: string
  goalLabel?: string
  goalValue?: number
  /** rating − goalValue (positive = already past the goal). */
  differenceFromGoal?: number

  sampleSize: number
  lastUpdated: string
}

/**
 * Population percentile assigned to each rating anchor. Configurable so the
 * meaning of "elite" (etc.) can be tuned without touching the engine.
 */
export interface BenchmarkComparisonConfig {
  percentileAnchors: {
    median: number
    top25: number
    top10: number
    elite: number
  }
}
