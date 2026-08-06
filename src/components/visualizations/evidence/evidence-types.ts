import type {
  VisualizationConfidence,
  VisualizationSeverity,
  VisualizationTrend,
} from '@/lib/visualization'

/**
 * Presentation-only evidence model.
 *
 * These types describe how already-computed coaching/analytics evidence is laid
 * out inside a drill-down panel. They never introduce new calculations — the
 * values are passed through from visualization models and explainability
 * structures.
 */

export interface EvidenceMetric {
  label: string
  /** Preformatted display value. */
  value: string
  trend?: VisualizationTrend
  /** Optional secondary hint (e.g. baseline, unit). */
  hint?: string
}

export type EvidenceTone =
  | 'default'
  | 'accent'
  | 'positive'
  | 'warning'
  | 'negative'

export interface EvidenceTagModel {
  label: string
  tone?: EvidenceTone
}

export interface EvidenceSectionModel {
  title: string
  description?: string
  metrics?: EvidenceMetric[]
  bullets?: string[]
  tags?: EvidenceTagModel[]
  severity?: VisualizationSeverity
}

export interface EvidenceModel {
  /** One-sentence "why" shown above the sections. */
  summary?: string
  confidence?: VisualizationConfidence
  sections: EvidenceSectionModel[]
  /** Shown when there are no sections and no summary. */
  emptyText?: string
}

/**
 * Optional enrichments a caller (with access to richer explainability
 * structures) can merge into the auto-derived evidence for a model.
 */
export interface EvidenceExtras {
  summary?: string
  confidence?: VisualizationConfidence
  prependSections?: EvidenceSectionModel[]
  appendSections?: EvidenceSectionModel[]
}
