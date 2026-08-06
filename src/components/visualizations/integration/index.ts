/**
 * Visualization integration layer (Phase 8C).
 *
 * These components wire already-computed analytics into Phase 8 visualization
 * models and render them via `VisualizationRenderer`. They contain no
 * calculations — analytics and coaching logic are untouched.
 */
export { VisualizationGrid } from './VisualizationGrid'
export { IntentSelector } from './IntentSelector'
export { WinConcernCard } from './WinConcernCard'
export {
  OverviewNarrativeSection,
  type OverviewNarrativeSectionId,
} from './OverviewNarrativeSection'
export { AimVisualSummary, type AimVisualSummaryProps } from './AimVisualSummary'
export { AimAnalyticsVisuals, type AimAnalyticsVisualsProps } from './AimAnalyticsVisuals'
export { LearningVisualSummary, type LearningVisualSummaryProps } from './LearningVisualSummary'
export { WaterVisualSummary, type WaterVisualSummaryProps } from './WaterVisualSummary'
export {
  pickPrimaryMetricName,
  findMetricName,
  buildCurrentHealthSnapshot,
} from './model-helpers'
