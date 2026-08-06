import type { MetricDirection } from './types'

type PerformanceSample = {
  value: number
  date: string
  logId: string
}

/** True when a metric value is safe to compare. */
export function isValidMetricValue(value: number): boolean {
  return Number.isFinite(value)
}

/**
 * Direction-aware comparison for personal best selection.
 * Ties prefer the later session date, then the later log id.
 */
export function isBetterPerformance(
  candidate: PerformanceSample,
  current: PerformanceSample,
  direction: MetricDirection
): boolean {
  if (!isValidMetricValue(candidate.value) || !isValidMetricValue(current.value)) {
    return false
  }

  if (direction === 'lower_better') {
    if (candidate.value < current.value) {
      return true
    }
    if (candidate.value > current.value) {
      return false
    }
  } else {
    if (candidate.value > current.value) {
      return true
    }
    if (candidate.value < current.value) {
      return false
    }
  }

  if (candidate.date !== current.date) {
    return candidate.date > current.date
  }

  return candidate.logId > current.logId
}
