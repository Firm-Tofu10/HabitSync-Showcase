/**
 * Visualization translation layer.
 *
 * Converts existing analytics outputs into visualization models. Translators
 * are pure and reuse analytics values verbatim — they never introduce new
 * calculations, thresholds, or recommendation logic.
 */
export {
  buildMetricTimeline,
  listMetricTimelineCategories,
  buildDailyTotalTrend,
  buildMultiSeriesDailyTrend,
  buildBarSeries,
  buildDistributionSeries,
  buildConsistencyCalendar,
} from './series-translators'
export type {
  MultiSeriesDailyTotals,
  MetricTimelineCategoryOption,
} from './series-translators'
export {
  buildCategoryHealthModel,
  buildWeaknessSnapshot,
  buildWeaknessSnapshotFromPrescription,
  buildWeaknessSnapshotFromFindings,
  buildTrainingDistribution,
} from './coaching-translators'
export {
  buildPerformanceSnapshot,
  buildReadinessSnapshot,
} from './status-translators'
export { buildSkillProfile } from './skill-translators'
