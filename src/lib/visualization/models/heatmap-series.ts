import type { VisualizationModelBase } from '../types/common'

/** One cell in a 2D heatmap grid. */
export interface HeatmapCell {
  /** Column key (e.g. week start date). */
  x: string
  /** Row key (e.g. weekday label). */
  y: string
  /** Raw value for the cell (e.g. sessions logged that day). */
  value: number
  /** Normalized 0..1 intensity relative to `maxValue`. */
  intensity: number
  label?: string
}

/**
 * HeatmapSeries — 2D grid intensity, typically a consistency calendar.
 *
 * Answers: "Am I building the habit?"
 */
export interface HeatmapSeries extends VisualizationModelBase {
  kind: 'heatmap_series'
  xLabels: string[]
  yLabels: string[]
  cells: HeatmapCell[]
  maxValue: number
}
