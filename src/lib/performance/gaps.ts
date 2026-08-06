import { isValidMetricValue } from '@/lib/analytics/compare'
import type { MetricDirection } from '@/lib/analytics/types'

import type { PerformanceRecord } from './types'

/**
 * Direction-aware gap: negative means current form is below the baseline.
 * Examples: current 92 vs career 100 → -8%; current 95 vs recent 96 → ~-1%.
 */
export function computePerformanceGapPercent(
  currentForm: number,
  baseline: number,
  direction: MetricDirection
): number | null {
  if (!isValidMetricValue(currentForm) || !isValidMetricValue(baseline)) {
    return null
  }

  if (baseline === 0) {
    return null
  }

  const rawGap = ((currentForm - baseline) / Math.abs(baseline)) * 100
  return direction === 'lower_better' ? -rawGap : rawGap
}

export function computePercentOfRecentPeak(
  currentForm: number | null,
  recentBest: number | null,
  direction: MetricDirection
): number | null {
  if (
    currentForm === null ||
    recentBest === null ||
    !isValidMetricValue(currentForm) ||
    !isValidMetricValue(recentBest) ||
    recentBest === 0
  ) {
    return null
  }

  if (direction === 'lower_better') {
    if (currentForm === 0) {
      return 100
    }

    return (recentBest / currentForm) * 100
  }

  return (currentForm / recentBest) * 100
}

export function subtractDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00`)
  date.setDate(date.getDate() - days)
  return date.toISOString().slice(0, 10)
}

/** Sessions whose date falls within the rolling window ending at referenceDate. */
export function filterEventsInWindow<T extends { performedDateKey: string }>(
  events: T[],
  windowDays: number,
  referenceDate: string
): T[] {
  const windowStart = subtractDays(referenceDate, windowDays)

  return events.filter(
    (event) =>
      event.performedDateKey >= windowStart &&
      event.performedDateKey <= referenceDate
  )
}

export function buildPerformanceRecord(
  input: {
    scopeType: PerformanceRecord['scopeType']
    scopeId: string
    scopeName: string
    metricId: string
    metricName: string
    unit: string | null
    direction: MetricDirection
    careerBest: number | null
    recentBest: number | null
    currentForm: number | null
    trendDirection: PerformanceRecord['trendDirection']
    lastUpdated: string | null
  },
  classify: (record: PerformanceRecord) => PerformanceRecord['formStatus']
): PerformanceRecord {
  const gapVsCareerPercent =
    input.currentForm !== null && input.careerBest !== null
      ? computePerformanceGapPercent(
          input.currentForm,
          input.careerBest,
          input.direction
        )
      : null

  const gapVsRecentPercent =
    input.currentForm !== null && input.recentBest !== null
      ? computePerformanceGapPercent(
          input.currentForm,
          input.recentBest,
          input.direction
        )
      : null

  const record: PerformanceRecord = {
    scopeType: input.scopeType,
    scopeId: input.scopeId,
    scopeName: input.scopeName,
    metricId: input.metricId,
    metricName: input.metricName,
    unit: input.unit,
    direction: input.direction,
    careerBest: input.careerBest,
    recentBest: input.recentBest,
    currentForm: input.currentForm,
    trendDirection: input.trendDirection,
    lastUpdated: input.lastUpdated,
    gapVsCareerPercent,
    gapVsRecentPercent,
    formStatus: null,
  }

  record.formStatus = classify(record)
  return record
}
