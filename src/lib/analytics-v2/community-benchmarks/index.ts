/**
 * Community Benchmark Engine (Analytics Engine V2.5 — Foundation).
 *
 * A second comparison layer: compares a user's Skill Rating against an external
 * population instead of only against themselves. Foundation pass — stable
 * interfaces + MOCK data only. See `docs/community-benchmark-engine.md`.
 */

export type {
  BenchmarkComparisonConfig,
  BenchmarkGoalProfile,
  BenchmarkScale,
  CategoryBenchmarkComparison,
  CommunityBenchmark,
  RatingBand,
} from './types'

export {
  DEFAULT_BENCHMARK_COMPARISON_CONFIG,
  estimatePercentile,
  resolveRatingBand,
  RATING_BAND_LABELS,
  RATING_BAND_ORDER,
} from './benchmark-rating'

export {
  MOCK_COMMUNITY_BENCHMARKS,
  getMockBenchmark,
} from './mock-benchmarks'

export {
  compareToBenchmark,
  resolveBenchmark,
  DEFAULT_BENCHMARK_LOOKUP,
} from './benchmark-engine'
export type {
  BenchmarkLookup,
  CompareToBenchmarkInput,
} from './benchmark-engine'
