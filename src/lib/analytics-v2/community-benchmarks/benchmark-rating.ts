import type {
  BenchmarkComparisonConfig,
  CommunityBenchmark,
  RatingBand,
} from './types'

/**
 * Scoring math for the Community Benchmark Engine: rating band resolution and
 * percentile estimation. Pure functions only — no dataset lookup or I/O.
 */

/** Display labels for each rating band. */
export const RATING_BAND_LABELS: Record<RatingBand, string> = {
  below_average: 'Below Average',
  average: 'Average',
  above_average: 'Above Average',
  advanced: 'Advanced',
  elite: 'Elite',
}

/** Ordered bands, weakest → strongest (useful for UI ordering / comparisons). */
export const RATING_BAND_ORDER: readonly RatingBand[] = [
  'below_average',
  'average',
  'above_average',
  'advanced',
  'elite',
]

/**
 * Default population percentiles for each rating anchor.
 *
 * "Elite" is deliberately the 99th percentile rather than 100 so the top slice
 * still has headroom. All values are configurable via
 * {@link BenchmarkComparisonConfig}.
 */
export const DEFAULT_BENCHMARK_COMPARISON_CONFIG: BenchmarkComparisonConfig = {
  percentileAnchors: {
    median: 50,
    top25: 75,
    top10: 90,
    elite: 99,
  },
}

function clamp0to100(value: number): number {
  return Math.max(0, Math.min(100, value))
}

function round1(value: number): number {
  return Math.round(value * 10) / 10
}

/**
 * Resolve the qualitative band for a rating using the benchmark's own
 * thresholds. Because the thresholds live in the dataset, the boundaries are
 * configurable by editing the benchmark — no hard-coded band cutoffs.
 */
export function resolveRatingBand(
  rating: number,
  benchmark: CommunityBenchmark
): RatingBand {
  if (rating >= benchmark.elite) return 'elite'
  if (rating >= benchmark.top10) return 'advanced'
  if (rating >= benchmark.top25) return 'above_average'
  if (rating >= benchmark.median) return 'average'
  return 'below_average'
}

type PercentileAnchor = { value: number; percentile: number }

/** Build the sorted, de-duplicated (value → percentile) anchor curve. */
function buildAnchorCurve(
  benchmark: CommunityBenchmark,
  config: BenchmarkComparisonConfig
): PercentileAnchor[] {
  const { percentileAnchors } = config
  const raw: PercentileAnchor[] = [
    { value: 0, percentile: 0 },
    { value: benchmark.median, percentile: percentileAnchors.median },
    { value: benchmark.top25, percentile: percentileAnchors.top25 },
    { value: benchmark.top10, percentile: percentileAnchors.top10 },
    { value: benchmark.elite, percentile: percentileAnchors.elite },
    { value: 100, percentile: 100 },
  ]

  // Sort by value and drop non-increasing duplicates so interpolation is stable
  // even if a dataset has coincident thresholds.
  const sorted = raw.slice().sort((a, b) => a.value - b.value)
  const curve: PercentileAnchor[] = []
  for (const anchor of sorted) {
    const last = curve[curve.length - 1]
    if (!last || anchor.value > last.value) {
      curve.push(anchor)
    } else {
      // Same value: keep the higher percentile so we never regress.
      last.percentile = Math.max(last.percentile, anchor.percentile)
    }
  }
  return curve
}

/**
 * Estimate the population percentile (0..100) for a rating via piecewise-linear
 * interpolation across the known anchors (median / top25 / top10 / elite),
 * bounded by (0,0) and (100,100).
 */
export function estimatePercentile(
  rating: number,
  benchmark: CommunityBenchmark,
  config: BenchmarkComparisonConfig = DEFAULT_BENCHMARK_COMPARISON_CONFIG
): number {
  const curve = buildAnchorCurve(benchmark, config)
  const clamped = clamp0to100(rating)

  if (clamped <= curve[0].value) return round1(curve[0].percentile)
  const last = curve[curve.length - 1]
  if (clamped >= last.value) return round1(last.percentile)

  for (let i = 0; i < curve.length - 1; i += 1) {
    const lo = curve[i]
    const hi = curve[i + 1]
    if (clamped >= lo.value && clamped <= hi.value) {
      const span = hi.value - lo.value
      if (span <= 0) return round1(hi.percentile)
      const t = (clamped - lo.value) / span
      return round1(lo.percentile + t * (hi.percentile - lo.percentile))
    }
  }

  return round1(last.percentile)
}
