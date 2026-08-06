import {
  BELOW_BASELINE_GAP_THRESHOLD,
  NEAR_PEAK_GAP_THRESHOLD,
} from './constants'
import type { FormStatus, PerformanceRecord } from './types'
import { formatPerformanceFormStatusLabel } from '@/lib/presentation/form-status-presentation'

export function classifyFormStatus(
  record: Pick<
    PerformanceRecord,
    | 'currentForm'
    | 'recentBest'
    | 'careerBest'
    | 'trendDirection'
    | 'gapVsRecentPercent'
    | 'gapVsCareerPercent'
  >
): FormStatus | null {
  if (record.currentForm === null) {
    return null
  }

  const gapReference = record.gapVsRecentPercent ?? record.gapVsCareerPercent
  if (gapReference !== null && gapReference >= NEAR_PEAK_GAP_THRESHOLD) {
    return 'NEAR_PEAK'
  }

  if (record.trendDirection === 'improving') {
    if (record.gapVsRecentPercent !== null && record.gapVsRecentPercent >= 0) {
      return 'ABOVE_BASELINE'
    }

    return 'RECOVERING'
  }

  if (record.trendDirection === 'declining') {
    return 'BELOW_BASELINE'
  }

  if (
    record.gapVsRecentPercent !== null &&
    record.gapVsRecentPercent < BELOW_BASELINE_GAP_THRESHOLD
  ) {
    return 'BELOW_BASELINE'
  }

  return 'STABLE'
}

/** Presentation label for FormStatus — delegates to shared presentation mapper. */
export function formatFormStatus(status: FormStatus | null): string {
  return formatPerformanceFormStatusLabel(status)
}
