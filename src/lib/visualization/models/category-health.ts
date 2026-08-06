import type {
  VisualizationModelBase,
  VisualizationSeverity,
  VisualizationTrend,
} from '../types/common'

/** Health state for a single skill/category. */
export interface CategoryHealthEntry {
  /** Analytics category id (e.g. 'tracking'). */
  categoryId: string
  label: string
  /** Score as surfaced by analytics (e.g. percent of recent peak); null when unknown. */
  score: number | null
  /** Form-status label passed through from analytics. */
  status: string
  trend: VisualizationTrend
  severity?: VisualizationSeverity
}

/**
 * CategoryHealthModel — relative health across skills/categories.
 *
 * Answers: "Which skills need work?"
 */
export interface CategoryHealthModel extends VisualizationModelBase {
  kind: 'category_health'
  entries: CategoryHealthEntry[]
}
