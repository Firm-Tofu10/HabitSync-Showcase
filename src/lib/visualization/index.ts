/**
 * Visualization Framework (Phase 8A).
 *
 * A presentation layer that sits between analytics and the UI:
 *
 *   Raw Metrics → Analytics Engine → Visualization Translator →
 *   Visualization Models → UI Components
 *
 * This layer produces standardized, UI-ready `VisualizationModel`s for any
 * archetype. It never computes analytics, tunes thresholds, or alters
 * coaching/recommendation logic — it only reshapes existing analytics for
 * display. See docs/visualization.md for the full architecture.
 */

// Core types
export type {
  VisualizationKind,
  VisualizationTrend,
  VisualizationConfidence,
  VisualizationSeverity,
  VisualizationMeta,
  VisualizationModelBase,
  VisualizationBundle,
  VisualizationProvider,
} from './types'

// Models (+ discriminated union)
export type {
  VisualizationModel,
  TrendSeries,
  TrendSeriesLine,
  TrendSeriesPoint,
  BarSeries,
  BarSeriesDatum,
  DistributionSeries,
  DistributionBin,
  TimelineSeries,
  TimelineEvent,
  HeatmapSeries,
  HeatmapCell,
  CategoryHealthModel,
  CategoryHealthEntry,
  RecommendationSnapshot,
  RecommendationSnapshotItem,
  PerformanceSnapshot,
  PerformanceSnapshotMetric,
  ReadinessSnapshot,
  SkillProfileModel,
  SkillProfileEntry,
  SkillProfileBalance,
} from './models'

// Registry
export { VisualizationRegistry, visualizationRegistry } from './registry'

// Translators
export {
  buildMetricTimeline,
  listMetricTimelineCategories,
  buildDailyTotalTrend,
  buildMultiSeriesDailyTrend,
  buildBarSeries,
  buildDistributionSeries,
  buildConsistencyCalendar,
  buildCategoryHealthModel,
  buildWeaknessSnapshot,
  buildWeaknessSnapshotFromPrescription,
  buildWeaknessSnapshotFromFindings,
  buildTrainingDistribution,
  buildPerformanceSnapshot,
  buildReadinessSnapshot,
  buildSkillProfile,
} from './translator'
export type { MultiSeriesDailyTotals, MetricTimelineCategoryOption } from './translator'

// Providers + registration
export {
  aimTrainingVisualizationProvider,
  learningVisualizationProvider,
  waterIntakeVisualizationProvider,
  registerDefaultVisualizationProviders,
  getVisualizationRegistryWithDefaults,
  type AimTrainingVisualizationContext,
  type LearningVisualizationContext,
  type WaterVisualizationContext,
} from './providers'

// Utils (shared, presentation-only)
export {
  mapTrendDirection,
  mapUpFlatDown,
  mapConfidence,
  clamp01,
  normalizeIntensity,
  roundTo,
} from './utils'
