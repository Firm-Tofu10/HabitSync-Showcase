export {
  DEFAULT_DAILY_GOAL_OZ,
  WATER_LOG_SOURCE,
  WATER_METRIC_NAMES,
} from './constants'

export { WATER_STEPPED_QUICK_LOG_STEPS_OZ } from './quick-log-steps'

export type {
  BuildWaterAnalyticsInput,
  WaterCoachingInsight,
  WaterCoachingInsightType,
  WaterCoachingProfile,
  WaterCoachingState,
  WaterCurrentForm,
  WaterEvaluationSummary,
  WaterFormStatus,
  WaterIntakeEntry,
} from './types'

export {
  buildDailyWaterTotals,
  computeAverageDailyIntake,
  computeDailyStreak,
  computeGoalCompletionPercent,
  computeLoggingStreak,
  computeWeeklyGoalHitRate,
  getDailyTotal,
  listRecentDates,
} from './daily-aggregates'

export {
  fetchWaterIntakeEntries,
  parseWaterIntakeEntries,
  resolveDailyGoalOz,
  resolveWaterIntakeMetricId,
  writeWaterIntakeLog,
  type WaterLogRow,
  type WriteWaterIntakeLogInput,
} from './logging'

import { buildWaterCoachingProfile } from './coaching'
import { buildWaterCurrentForm, buildWaterIntakeSnapshot } from './current-form'
import { evaluateWaterIntakeHabit } from './evaluation'
import type { BuildWaterAnalyticsInput } from './types'

export { buildWaterCoachingProfile } from './coaching'
export { buildWaterCurrentForm, buildWaterIntakeSnapshot } from './current-form'
export { evaluateWaterIntakeHabit } from './evaluation'

export {
  buildHydrationTargetProfile,
  computeHydrationTarget,
  type ActivityLevel,
  type ClimateProfile,
  type HydrationProfileInput,
  type HydrationTargetProfile,
} from './hydration-target'

export function buildWaterIntakeAnalytics(input: BuildWaterAnalyticsInput) {
  return {
    coaching: buildWaterCoachingProfile(input),
    currentForm: buildWaterCurrentForm(input),
    evaluation: evaluateWaterIntakeHabit(input),
    snapshot: buildWaterIntakeSnapshot(input),
  }
}
