import type { VisualizationModelBase } from '../types/common'

/** One bucket in a distribution/histogram. */
export interface DistributionBin {
  label: string
  count: number
  /** Optional numeric range covered by this bin. */
  rangeStart?: number
  rangeEnd?: number
}

/**
 * DistributionSeries — how recorded values spread across buckets.
 *
 * Answers: "How long are my typical sessions?" / "How spread out are my results?"
 */
export interface DistributionSeries extends VisualizationModelBase {
  kind: 'distribution_series'
  bins: DistributionBin[]
  /** Total sample count across all bins. */
  total: number
}
