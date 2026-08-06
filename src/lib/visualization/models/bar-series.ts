import type { VisualizationModelBase } from '../types/common'

/** One bar in a categorical comparison. */
export interface BarSeriesDatum {
  label: string
  value: number
  /** Optional analytics category id for coloring/filtering. */
  categoryId?: string
  /** Optional secondary annotation (e.g. "12 sessions"). */
  sublabel?: string
}

/**
 * BarSeries — categorical comparison of a single measure.
 *
 * Answers: "Where am I spending practice time?" / "What am I studying?"
 */
export interface BarSeries extends VisualizationModelBase {
  kind: 'bar_series'
  axisLabel?: string
  bars: BarSeriesDatum[]
  orientation?: 'vertical' | 'horizontal'
}
