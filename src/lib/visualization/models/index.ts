/**
 * Visualization models (Phase 8A).
 *
 * A `VisualizationModel` is a UI-ready description of a single chart/summary.
 * Each model answers exactly one user question and is produced by the
 * translation layer from existing analytics — never by new calculations.
 */
import type { BarSeries } from './bar-series'
import type { CategoryHealthModel } from './category-health'
import type { DistributionSeries } from './distribution-series'
import type { HeatmapSeries } from './heatmap-series'
import type { PerformanceSnapshot } from './performance-snapshot'
import type { ReadinessSnapshot } from './readiness-snapshot'
import type { RecommendationSnapshot } from './recommendation-snapshot'
import type { SkillProfileModel } from './skill-profile'
import type { TimelineSeries } from './timeline-series'
import type { TrendSeries } from './trend-series'

export type {
  TrendSeries,
  TrendSeriesLine,
  TrendSeriesPoint,
} from './trend-series'
export type { BarSeries, BarSeriesDatum } from './bar-series'
export type {
  DistributionSeries,
  DistributionBin,
} from './distribution-series'
export type { TimelineSeries, TimelineEvent } from './timeline-series'
export type { HeatmapSeries, HeatmapCell } from './heatmap-series'
export type {
  CategoryHealthModel,
  CategoryHealthEntry,
} from './category-health'
export type {
  RecommendationSnapshot,
  RecommendationSnapshotItem,
} from './recommendation-snapshot'
export type {
  PerformanceSnapshot,
  PerformanceSnapshotMetric,
} from './performance-snapshot'
export type { ReadinessSnapshot } from './readiness-snapshot'
export type {
  SkillProfileModel,
  SkillProfileEntry,
  SkillProfileBalance,
} from './skill-profile'

/** Discriminated union of every visualization model. */
export type VisualizationModel =
  | TrendSeries
  | BarSeries
  | DistributionSeries
  | TimelineSeries
  | HeatmapSeries
  | CategoryHealthModel
  | RecommendationSnapshot
  | PerformanceSnapshot
  | ReadinessSnapshot
  | SkillProfileModel
