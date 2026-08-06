/**
 * Analytics Engine V2 (Proof of Concept).
 *
 * Modular analytics engines that consume existing analytics/sessions and are
 * independent of the visualization layer. See `docs/analytics-engine-v2.md`.
 *
 *   Sessions ──► Weighted Category Attribution ──► Category Statistics ──► Skill Rating
 *                                                                              │
 *                                                     Community Benchmarks ◄────┘ (V2.5)
 *
 * Only the Skill Profile visualization consumes these engines today; all other
 * visualizations remain on V1 analytics. The Community Benchmark layer (V2.5)
 * is a foundation/mock-data pass and is an optional, additive comparison.
 */

// Weighted Category Attribution
export {
  attributeScenario,
  isNormalizedWeightMap,
  normalizeWeights,
  sumWeights,
  FALLBACK_ATTRIBUTION,
  WEIGHT_SUM_EPSILON,
} from './attribution/attribution-engine'
export {
  SCENARIO_CATEGORY_WEIGHTS,
  WEIGHTED_SCENARIO_OVERRIDES,
} from './attribution/category-weights'
export type {
  AttributionSource,
  CategoryWeightMap,
  ScenarioAttribution,
} from './attribution/types'

// Category Statistics (shared model)
export { buildCategoryStatistics } from './category-statistics/category-statistics'
export type { BuildCategoryStatisticsOptions } from './category-statistics/category-statistics'
export type { CategoryStatistics } from './category-statistics/types'

// Skill Rating
export {
  computeSampleConfidence,
  computeSkillRating,
  CONFIDENCE_SATURATION_SESSIONS,
  SKILL_RATING_WEIGHTS,
} from './skill-rating/skill-rating'
export type { SkillRatingInput } from './skill-rating/skill-rating'
export type { SkillRating, SkillRatingComponents } from './skill-rating/types'

// Community Benchmarks (V2.5 foundation — mock data, optional consumer)
export {
  compareToBenchmark,
  DEFAULT_BENCHMARK_COMPARISON_CONFIG,
  DEFAULT_BENCHMARK_LOOKUP,
  estimatePercentile,
  getMockBenchmark,
  MOCK_COMMUNITY_BENCHMARKS,
  RATING_BAND_LABELS,
  RATING_BAND_ORDER,
  resolveBenchmark,
  resolveRatingBand,
} from './community-benchmarks'
export type {
  BenchmarkComparisonConfig,
  BenchmarkGoalProfile,
  BenchmarkLookup,
  BenchmarkScale,
  CategoryBenchmarkComparison,
  CommunityBenchmark,
  CompareToBenchmarkInput,
  RatingBand,
} from './community-benchmarks'
