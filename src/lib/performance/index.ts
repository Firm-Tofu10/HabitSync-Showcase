/**
 * Performance Engine — execution quality vs personal baselines.
 * Spec: docs/architecture/system-specifications/performance.md
 */
export {
  RECENT_RECORD_WINDOW_DAYS,
  RECENT_RECORDS_WINDOW_DAYS,
  CURRENT_FORM_WINDOW_SIZE,
  NEAR_PEAK_GAP_THRESHOLD,
  BELOW_BASELINE_GAP_THRESHOLD,
  PRIMARY_OVERVIEW_METRICS,
} from './constants'

export type {
  ScopeType,
  FormStatus,
  PerformanceMetricRecord,
  PerformanceRecord,
  PerformanceRecordGroup,
  PerformanceOverviewItem,
  CurrentFormOverviewItem,
  CategoryFormFlag,
  CategoryFormSnapshot,
  PerformanceEvaluationContext,
  PerformanceExecutionEvent,
  PerformanceScopeTrend,
  HabitPerformanceSignals,
  PerformanceMetricComponent,
  PerformanceEvidence,
  PerformanceResult,
} from './types'

export { PERFORMANCE_ENGINE_VERSION } from './types'

export {
  computePerformanceGapPercent,
  computePercentOfRecentPeak,
  subtractDays,
  filterEventsInWindow,
} from './gaps'

export { classifyFormStatus, formatFormStatus } from './form-status'

export {
  filterSessionsInWindow,
  buildScenarioPerformanceRecords,
  buildCategoryPerformanceRecords,
  buildPerformanceAnalytics,
  groupScenarioPerformanceRecords,
  groupCategoryPerformanceRecords,
  buildHabitScopeRecord,
} from './records'

export type {
  PerformanceAnalyticsInput,
  PerformanceAnalyticsResult,
} from './records'

export {
  buildPerformanceOverview,
  buildCurrentFormOverviewSummary,
  resolveDominantFormStatus,
  resolveAggregateTrend,
  formatPerformanceValue,
  formatGapPercent,
  formatPercentOfRecentPeak,
} from './overview'

export {
  buildCategoryFormSnapshots,
  getImprovingCategories,
  getDecliningCategories,
  getNeglectedCategories,
  getLowVolumeCategories,
  rankCategoriesForCoachingPriority,
} from './snapshots'

export type { CategoryFormOptions } from './snapshots'

export {
  computePerformanceConfidence,
  buildPerformanceEvidence,
  countExecutionSamples,
} from './evidence'

export { evaluatePerformance, assemblePerformanceResult } from './evaluate'

export {
  evaluateAimTrainingPerformance,
} from './adapters/aim'
export type { AimPerformanceAdapterInput } from './adapters/aim'

export {
  evaluateLearningPerformance,
} from './adapters/learning'
export type { LearningPerformanceAdapterInput } from './adapters/learning'

export {
  evaluateWaterIntakePerformance,
} from './adapters/water'
export type { WaterPerformanceAdapterInput } from './adapters/water'
