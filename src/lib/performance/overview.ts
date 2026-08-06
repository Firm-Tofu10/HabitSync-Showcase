import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { formatPersonalBestValue } from '@/lib/analytics/personal-best'

import { PRIMARY_OVERVIEW_METRICS } from './constants'
import { computePercentOfRecentPeak } from './gaps'
import { groupCategoryPerformanceRecords } from './records'
import type {
  CurrentFormOverviewItem,
  FormStatus,
  PerformanceOverviewItem,
  PerformanceRecord,
} from './types'

function pickPrimaryOverviewRecord(
  records: PerformanceRecord[]
): PerformanceRecord | null {
  for (const metricName of PRIMARY_OVERVIEW_METRICS) {
    const match = records.find((record) => record.metricName === metricName)
    if (match) {
      return match
    }
  }

  return records[0] ?? null
}

/** Compact overview items — one primary metric per category. */
export function buildPerformanceOverview(
  categoryRecords: PerformanceRecord[]
): PerformanceOverviewItem[] {
  const groups = groupCategoryPerformanceRecords(categoryRecords)

  return groups
    .map((group) => {
      const primary = pickPrimaryOverviewRecord(group.records)
      if (!primary) {
        return null
      }

      return {
        category: primary.scopeId,
        scopeName: primary.scopeName,
        metricName: primary.metricName,
        percentOfRecentPeak: computePercentOfRecentPeak(
          primary.currentForm,
          primary.recentBest,
          primary.direction
        ),
        formStatus: primary.formStatus,
        trendDirection: primary.trendDirection,
      }
    })
    .filter((item): item is PerformanceOverviewItem => item !== null)
}

/** @deprecated Use buildPerformanceOverview — kept for coaching pipeline compatibility. */
export function buildCurrentFormOverviewSummary(
  categoryRecords: PerformanceRecord[]
): CurrentFormOverviewItem[] {
  return buildPerformanceOverview(categoryRecords).map((item) => ({
    ...item,
    category: item.category as ScenarioCategory,
  }))
}

export function resolveDominantFormStatus(
  overview: PerformanceOverviewItem[],
  habitRecords: PerformanceRecord[],
  scenarioRecords: PerformanceRecord[]
): FormStatus | null {
  return (
    overview[0]?.formStatus ??
    habitRecords[0]?.formStatus ??
    scenarioRecords[0]?.formStatus ??
    null
  )
}

export function resolveAggregateTrend(
  overview: PerformanceOverviewItem[],
  habitRecords: PerformanceRecord[]
): import('@/lib/analytics/types').TrendDirection | null {
  return overview[0]?.trendDirection ?? habitRecords[0]?.trendDirection ?? null
}

export function formatPerformanceValue(
  value: number | null,
  unit: string | null
): string {
  if (value === null) {
    return '—'
  }

  return formatPersonalBestValue({ value, unit })
}

export function formatGapPercent(gap: number | null): string {
  if (gap === null) {
    return '—'
  }

  const sign = gap > 0 ? '+' : ''
  return `${sign}${gap.toFixed(1)}%`
}

export function formatPercentOfRecentPeak(percent: number | null): string {
  if (percent === null) {
    return '—'
  }

  return `${Math.round(percent)}% of Recent Peak`
}
