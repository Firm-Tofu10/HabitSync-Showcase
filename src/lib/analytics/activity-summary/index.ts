export type {
  ActivitySummaryMetric,
  ActivitySummaryMetricGroup,
  HabitActivitySummary,
  HealthStatusPresentation,
} from './types'

export {
  groupActivitySummaryMetrics,
  shouldRenderGroupedActivitySummary,
  GROUP_LABELS,
} from './metric-groups'

export {
  buildActivitySummary,
  buildUnsupportedArchetypeSummary,
  type BuildActivitySummaryInput,
} from './build-activity-summary'

export {
  translateAimTrainingActivitySummary,
  translateLearningActivitySummary,
  translateWaterIntakeActivitySummary,
} from './summary-translators'

export {
  formatCanonicalOrActiveStreakLabel,
  formatCompactStreakLabel,
  resolveCanonicalOrActiveStreak,
  resolveHierarchicalStreakPresentation,
} from './canonical-streak'

export { presentFormStatus, presentHealthStatus } from './health-presentation'

export {
  computeLongestConsecutiveDayStreak,
  computeLongestStreakFromLogs,
} from './streak-utils'

export {
  PLATFORM_DASHBOARD_ARCHETYPE_IDS,
  filterHabitsForPlatformDashboard,
  supportsPlatformDashboard,
} from './dashboard-eligibility'
