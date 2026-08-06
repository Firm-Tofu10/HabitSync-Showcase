import type {
  VisualizationModelBase,
  VisualizationSeverity,
} from '../types/common'

/** A single prioritized recommendation for display. */
export interface RecommendationSnapshotItem {
  categoryId: string
  label: string
  /** Primary reason text, passed through from analytics. */
  headline: string
  priority: number
  severity?: VisualizationSeverity
  suggestedScenarios: string[]
  /** Supporting evidence strings (already formatted by analytics). */
  evidence: string[]

  // Actionable "prescription" fields — reused from the existing coaching
  // prescription layer (no new analytics). Undefined when unavailable.
  /** The scenario to actually run (first suggested scenario). */
  primaryScenario?: string
  /** Suggested run volume, e.g. "3–5 runs" (from coaching prescription). */
  suggestedRuns?: string
  /** Fatigue cost of the primary scenario: "Low" | "Medium" | "High". */
  fatigueCost?: string
  /** Expected benefit label derived from recommendation type (e.g. "Recover"). */
  benefit?: string
}

/**
 * RecommendationSnapshot — what to focus on next.
 *
 * Answers: "What should I train today?"
 */
export interface RecommendationSnapshot extends VisualizationModelBase {
  kind: 'recommendation_snapshot'
  items: RecommendationSnapshotItem[]
}
