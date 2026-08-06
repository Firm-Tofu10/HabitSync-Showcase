import { buildCategoryActivitySummaries } from '@/lib/analytics/category-trends'
import type {
  CategoryActivitySummary,
  CategoryTrendSummary,
  SessionRecord,
  TrendSummary,
} from '@/lib/analytics/types'

import { assemblePerformanceResult } from '../evaluate'
import { buildPerformanceAnalytics } from '../records'
import { buildCategoryFormSnapshots } from '../snapshots'
import type { PerformanceResult } from '../types'

export type AimPerformanceAdapterInput = {
  habitId: string
  sessions: SessionRecord[]
  trendSummaries: TrendSummary[]
  categoryTrendSummaries: CategoryTrendSummary[]
  referenceDate: string
  categoryActivitySummaries?: CategoryActivitySummary[]
}

export function evaluateAimTrainingPerformance(
  input: AimPerformanceAdapterInput
): PerformanceResult {
  const analytics = buildPerformanceAnalytics({
    sessions: input.sessions,
    trendSummaries: input.trendSummaries,
    categoryTrendSummaries: input.categoryTrendSummaries,
    referenceDate: input.referenceDate,
  })

  const activitySummaries =
    input.categoryActivitySummaries ??
    buildCategoryActivitySummaries(input.categoryTrendSummaries)

  return assemblePerformanceResult({
    context: {
      habitId: input.habitId,
      archetypeId: 'aim_training',
      referenceDate: input.referenceDate,
    },
    scenarioRecords: analytics.scenarioRecords,
    categoryRecords: analytics.categoryRecords,
    categorySnapshots: buildCategoryFormSnapshots(activitySummaries, {
      referenceDate: input.referenceDate,
    }),
    sampleCount: input.sessions.length,
  })
}
