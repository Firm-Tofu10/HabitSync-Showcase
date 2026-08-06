import { subtractDays } from '@/lib/human-performance/training-dates'

import { uniqueSortedDates } from './rates'

/**
 * Data-sufficiency confidence (0–100) from active-day volume in the 90-day window.
 * Step thresholds align with Performance sample-confidence philosophy.
 */
export function computeConsistencyConfidence(
  activeDateKeys: string[],
  referenceDate: string
): number {
  const sorted = uniqueSortedDates(activeDateKeys)
  const windowStart = subtractDays(referenceDate, 89)
  const activeDays90d = sorted.filter(
    (date) => date >= windowStart && date <= referenceDate
  ).length

  if (activeDays90d === 0) {
    return 10
  }
  if (activeDays90d === 1) {
    return 25
  }
  if (activeDays90d < 5) {
    return 40
  }
  if (activeDays90d < 10) {
    return 60
  }
  if (activeDays90d < 20) {
    return 80
  }
  return 100
}
