export { buildAlphaPortfolioContract, getCanonicalMetricNamesForArchetype, LEGACY_RETIRABLE_METRIC_NAMES } from './contract'
export { detectPortfolioDrift } from './detect'
export { inspectPortfolio } from './inspect'
export {
  buildCategoryHealth,
  buildPortfolioRepairSummary,
  CATEGORY_LABELS,
  formatPortfolioRepairReport,
  resolveOverallStatus,
} from './report'
export {
  isTimelineCompatibleArchetype,
  resolveExpectedOverviewRoute,
  resolveLoggerSourceForArchetype,
  resolveOverviewRouteForArchetype,
} from './presentation-checks'
export { runPortfolioRepair, verifyPortfolioRepair } from './run-portfolio-repair'
export type {
  ExpectedCompletionGroup,
  ExpectedPortfolioHabit,
  InspectedGoal,
  InspectedHabit,
  InspectedMetric,
  PortfolioCategoryHealth,
  PortfolioContract,
  PortfolioDriftItem,
  PortfolioInspectionSnapshot,
  PortfolioRepairActionSummary,
  PortfolioRepairCategory,
  PortfolioRepairOptions,
  PortfolioRepairReport,
} from './types'
