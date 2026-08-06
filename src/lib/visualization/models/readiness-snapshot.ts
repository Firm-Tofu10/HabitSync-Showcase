import type {
  VisualizationConfidence,
  VisualizationModelBase,
} from '../types/common'

/**
 * ReadinessSnapshot — current readiness state and supporting evidence.
 *
 * Answers: "Am I ready to perform?"
 */
export interface ReadinessSnapshot extends VisualizationModelBase {
  kind: 'readiness_snapshot'
  /** Readiness state label passed through from analytics (e.g. 'READY'). */
  state: string
  /** Readiness score as produced by analytics. */
  score: number
  confidence: VisualizationConfidence
  /** Evidence strings already formatted by analytics. */
  evidence: string[]
  /** Optional gauge bounds for a dial/gauge rendering. */
  gauge?: {
    min: number
    max: number
    value: number
  }
}
