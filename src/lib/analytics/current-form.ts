/**
 * Backward-compatibility shim — Performance Engine owns execution quality logic.
 * Spec: docs/architecture/system-specifications/performance.md
 *
 * @deprecated Import from `@/lib/performance` for new code.
 */
export {
  RECENT_RECORD_WINDOW_DAYS,
  RECENT_RECORDS_WINDOW_DAYS,
  CURRENT_FORM_WINDOW_SIZE,
  type ScopeType,
  type FormStatus,
  type PerformanceRecord,
  type PerformanceRecordGroup,
  type CurrentFormOverviewItem,
  type PerformanceAnalyticsInput,
  type PerformanceAnalyticsResult,
  filterSessionsInWindow,
  computePerformanceGapPercent,
  computePercentOfRecentPeak,
  classifyFormStatus,
  buildScenarioPerformanceRecords,
  buildCategoryPerformanceRecords,
  buildPerformanceAnalytics,
  groupScenarioPerformanceRecords,
  groupCategoryPerformanceRecords,
  buildCurrentFormOverviewSummary,
  formatPerformanceValue,
  formatGapPercent,
  formatPercentOfRecentPeak,
  formatFormStatus,
} from '@/lib/performance'
