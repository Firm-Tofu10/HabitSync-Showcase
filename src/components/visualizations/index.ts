/**
 * HabitSync visualization component library (Phase 8B).
 *
 * Renders the Visualization Models from Phase 8A. Components are presentation
 * only and never access analytics directly — pages pass a `VisualizationModel`
 * to `VisualizationRenderer`, which selects the correct component.
 */

// Card + generic renderer
export { ChartCard, type ChartCardProps } from './ChartCard'
export {
  VisualizationRenderer,
  type VisualizationRendererProps,
} from './VisualizationRenderer'

// Chart primitives
export { LineChart, type LineChartProps } from './LineChart'
export { AreaChart, type AreaChartProps } from './AreaChart'
export { BarChart, type BarChartProps } from './BarChart'
export { DonutChart, type DonutChartProps } from './DonutChart'
export { RadarChart, type RadarChartProps } from './RadarChart'
export { GaugeChart, type GaugeChartProps } from './GaugeChart'
export { Sparkline, type SparklineProps } from './Sparkline'

// Custom / composite visualizations
export { HeatmapCalendar, type HeatmapCalendarProps } from './HeatmapCalendar'
export { Timeline, type TimelineProps } from './Timeline'
export { CategoryHealth, type CategoryHealthProps } from './CategoryHealth'
export {
  RecommendationSnapshot,
  type RecommendationSnapshotProps,
} from './RecommendationSnapshot'
export {
  PerformanceSnapshot,
  type PerformanceSnapshotProps,
} from './PerformanceSnapshot'
export { ReadinessSnapshot, type ReadinessSnapshotProps } from './ReadinessSnapshot'
export { SkillProfile, type SkillProfileProps } from './SkillProfile'

// Shared display types + theme (for advanced/custom usage)
export type { VisualizationDisplayProps } from './types'
export { chartTheme, categoricalPalette } from './theme'

// Explainability / drill-down layer (Phase 8D)
export {
  ExpandableEvidencePanel,
  EvidenceSection,
  EvidenceMetricRow,
  EvidenceTag,
  ConfidenceIndicator,
  useDrillDown,
  buildModelEvidence,
  type DrillDownController,
  type EvidenceModel,
  type EvidenceExtras,
  type EvidenceSectionModel,
  type EvidenceMetric,
  type EvidenceTagModel,
  type EvidenceTone,
} from './evidence'
