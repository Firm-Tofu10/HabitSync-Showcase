import { isValidMetricValue } from '@/lib/analytics/compare'
import type { MetricDirection } from '@/lib/analytics/types'

/**
 * Direction-aware percent of the category ceiling, clamped to 0..100.
 * higher_better → value/best; lower_better → best/value.
 */
export function percentOfBest(
  value: number | null,
  best: number | null,
  direction: MetricDirection
): number | null {
  if (
    value === null ||
    best === null ||
    !isValidMetricValue(value) ||
    !isValidMetricValue(best) ||
    best === 0
  ) {
    return null
  }

  let ratio: number
  if (direction === 'lower_better') {
    if (value === 0) {
      return 100
    }
    ratio = best / value
  } else {
    ratio = value / best
  }

  return Math.max(0, Math.min(100, ratio * 100))
}
