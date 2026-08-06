/**
 * Core visualization primitives (Phase 8A).
 *
 * Presentation architecture only. These types describe *how analytics data is
 * shaped for display* — they never compute or alter analytics values.
 *
 * Every visualization model answers exactly ONE user question (see `question`).
 */

/** Discriminant for every visualization model. */
export type VisualizationKind =
  | 'trend_series'
  | 'bar_series'
  | 'distribution_series'
  | 'timeline_series'
  | 'heatmap_series'
  | 'category_health'
  | 'recommendation_snapshot'
  | 'performance_snapshot'
  | 'readiness_snapshot'
  | 'skill_profile'

/** Direction indicator used across visualization models (UI-facing, not analytics). */
export type VisualizationTrend = 'up' | 'down' | 'flat' | 'unknown'

/** Confidence level mirrored from analytics confidence scales for display. */
export type VisualizationConfidence = 'low' | 'medium' | 'high'

/** Severity indicator reused for weakness/health emphasis. */
export type VisualizationSeverity = 'high' | 'medium' | 'low'

/** Shared metadata every visualization model carries. */
export interface VisualizationMeta {
  /** Stable id, unique within a provider bundle. */
  id: string
  /** Short human title, e.g. "Performance Timeline". */
  title: string
  /** The single user question this visualization answers. */
  question: string
  /** Optional longer subtitle / description. */
  description?: string
  /** Optional unit label for numeric values (e.g. "oz", "min", "%"). */
  unit?: string | null
  /** Archetype this model was produced for (provenance). */
  archetypeId?: string
  /**
   * True when the underlying analytics had insufficient data to populate the
   * model meaningfully. UI should render an empty state rather than a chart.
   */
  empty?: boolean
}

/** Base shape shared by all discriminated visualization models. */
export interface VisualizationModelBase extends VisualizationMeta {
  kind: VisualizationKind
}
