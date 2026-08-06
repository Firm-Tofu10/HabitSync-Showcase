import {
  DEFAULT_BENCHMARK_COMPARISON_CONFIG,
  estimatePercentile,
  resolveRatingBand,
} from './benchmark-rating'
import { getMockBenchmark } from './mock-benchmarks'
import type {
  BenchmarkComparisonConfig,
  CategoryBenchmarkComparison,
  CommunityBenchmark,
} from './types'

/**
 * Community Benchmark Engine — orchestration layer.
 *
 * Resolves a benchmark dataset for an archetype/category and compares a user's
 * rating against it. The dataset source is pluggable via {@link BenchmarkLookup}
 * so today's mock provider can be swapped for a real one with no call-site
 * changes. See `docs/community-benchmark-engine.md`.
 */

/** Pluggable dataset resolver. Defaults to the bundled mock provider. */
export type BenchmarkLookup = (
  archetypeId: string,
  category: string
) => CommunityBenchmark | undefined

/** The active benchmark provider. Real datasets will replace the mock here. */
export const DEFAULT_BENCHMARK_LOOKUP: BenchmarkLookup = getMockBenchmark

export interface CompareToBenchmarkInput {
  archetypeId: string
  category: string
  /** User rating on the benchmark's scale (0..100 Skill Rating by default). */
  rating: number
  /** Explicit benchmark; when omitted, `lookup` resolves one. */
  benchmark?: CommunityBenchmark
  /** Dataset resolver; defaults to the mock provider. */
  lookup?: BenchmarkLookup
  /** Optional goal profile id to compute `differenceFromGoal` against. */
  goalProfileId?: string
  config?: BenchmarkComparisonConfig
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/** Resolve a benchmark for an archetype/category (undefined when unavailable). */
export function resolveBenchmark(
  archetypeId: string,
  category: string,
  lookup: BenchmarkLookup = DEFAULT_BENCHMARK_LOOKUP
): CommunityBenchmark | undefined {
  return lookup(archetypeId, category)
}

/**
 * Compare a rating against a community benchmark.
 *
 * Returns `null` when no benchmark is available for the archetype/category, so
 * callers can degrade gracefully (the Skill Profile simply omits the optional
 * benchmark fields).
 */
export function compareToBenchmark(
  input: CompareToBenchmarkInput
): CategoryBenchmarkComparison | null {
  const benchmark =
    input.benchmark ??
    resolveBenchmark(input.archetypeId, input.category, input.lookup)
  if (!benchmark) {
    return null
  }

  const config = input.config ?? DEFAULT_BENCHMARK_COMPARISON_CONFIG
  const { rating } = input

  const goal = input.goalProfileId
    ? benchmark.goalProfiles.find((profile) => profile.id === input.goalProfileId)
    : undefined

  return {
    archetypeId: benchmark.archetypeId,
    category: benchmark.category,
    rating: round1(rating),
    populationAverage: benchmark.populationAverage,
    differenceFromAverage: round1(rating - benchmark.populationAverage),
    estimatedPercentile: estimatePercentile(rating, benchmark, config),
    ratingBand: resolveRatingBand(rating, benchmark),
    goalProfileId: goal?.id,
    goalLabel: goal?.label,
    goalValue: goal?.targetValue,
    differenceFromGoal: goal ? round1(rating - goal.targetValue) : undefined,
    sampleSize: benchmark.sampleSize,
    lastUpdated: benchmark.lastUpdated,
  }
}
