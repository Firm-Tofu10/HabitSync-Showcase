/**
 * Explainability / drill-down layer (Phase 8D).
 *
 * Turns each visualization into a gateway to its supporting coaching evidence.
 * Components render structured evidence models built from existing analytics /
 * visualization data — no calculations happen here.
 */
export { ExpandableEvidencePanel } from './ExpandableEvidencePanel'
export { EvidenceSection } from './EvidenceSection'
export { EvidenceMetricRow } from './EvidenceMetricRow'
export { EvidenceTag } from './EvidenceTag'
export { ConfidenceIndicator } from './ConfidenceIndicator'
export { useDrillDown, type DrillDownController } from './useDrillDown'
export { buildModelEvidence } from './build-model-evidence'
export type {
  EvidenceModel,
  EvidenceExtras,
  EvidenceSectionModel,
  EvidenceMetric,
  EvidenceTagModel,
  EvidenceTone,
} from './evidence-types'
