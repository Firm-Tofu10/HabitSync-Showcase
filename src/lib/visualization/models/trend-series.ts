import type { VisualizationModelBase, VisualizationTrend } from '../types/common'

/** One ordered point in a trend line. */
export interface TrendSeriesPoint {
  /** X value — an ISO date or an ordered label. */
  x: string
  /** Y value; null represents a gap (missing sample). */
  y: number | null
  /** Optional per-point annotation for tooltips. */
  label?: string
}

/** A single line within a trend series (supports multi-line overlays). */
export interface TrendSeriesLine {
  id: string
  label: string
  points: TrendSeriesPoint[]
  /** Direction for this line (mapped from analytics, not recomputed). */
  direction?: VisualizationTrend
  /** Optional analytics category id for filtering/coloring. */
  categoryId?: string
}

/**
 * TrendSeries — ordered values over time or session index.
 *
 * Answers: "Am I improving?" / "Am I becoming more accurate?"
 */
export interface TrendSeries extends VisualizationModelBase {
  kind: 'trend_series'
  xAxisLabel?: string
  yAxisLabel?: string
  lines: TrendSeriesLine[]
  /** Overall direction across the series when a single summary applies. */
  direction?: VisualizationTrend
}
