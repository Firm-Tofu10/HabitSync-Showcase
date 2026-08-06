import type {
  VisualizationModelBase,
  VisualizationTrend,
} from '../types/common'

/** One metric within a performance snapshot. */
export interface PerformanceSnapshotMetric {
  label: string
  /** Preformatted display value (e.g. "64 oz", "92%"). */
  value: string
  /** Optional raw numeric value for future charting. */
  numericValue?: number | null
  trend?: VisualizationTrend
  detail?: string
}

/**
 * PerformanceSnapshot — a compact at-a-glance status.
 *
 * Answers: "How am I performing right now?"
 */
export interface PerformanceSnapshot extends VisualizationModelBase {
  kind: 'performance_snapshot'
  /** Optional headline value (e.g. current form label). */
  headlineValue?: string
  headlineLabel?: string
  metrics: PerformanceSnapshotMetric[]
}
