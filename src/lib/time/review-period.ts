import { getCalendarWeekRange } from '@/lib/consistency/calendar-week'
import { startOfMonth, parseDate } from '@/lib/human-performance/training-dates'

/** Review horizons supported for Goal Reviews (Product Memory weekly+). */
export const REVIEW_HORIZONS = ['weekly', 'monthly', 'quarterly', 'yearly'] as const

export type ReviewHorizon = (typeof REVIEW_HORIZONS)[number]

/**
 * Derived period boundaries for reflection and Product Memory.
 * @see docs/architecture/time-system.md § ReviewPeriod
 */
export type ReviewPeriod = {
  horizon: ReviewHorizon
  referenceDate: string
  periodStartDateKey: string
  periodEndDateKey: string
  timezone: string
}

export function startOfQuarter(date: string): string {
  const d = parseDate(date)
  const quarterStartMonth = Math.floor(d.getMonth() / 3) * 3
  d.setMonth(quarterStartMonth, 1)
  return d.toISOString().slice(0, 10)
}

export function startOfYear(date: string): string {
  return `${date.slice(0, 4)}-01-01`
}

export function deriveReviewPeriod(
  horizon: ReviewHorizon,
  referenceDate: string,
  timezone = 'UTC'
): ReviewPeriod {
  let periodStartDateKey: string

  switch (horizon) {
    case 'weekly': {
      periodStartDateKey = getCalendarWeekRange(referenceDate).weekStart
      break
    }
    case 'monthly': {
      periodStartDateKey = startOfMonth(referenceDate)
      break
    }
    case 'quarterly': {
      periodStartDateKey = startOfQuarter(referenceDate)
      break
    }
    case 'yearly': {
      periodStartDateKey = startOfYear(referenceDate)
      break
    }
  }

  return {
    horizon,
    referenceDate,
    periodStartDateKey,
    periodEndDateKey: referenceDate,
    timezone,
  }
}

export function presentReviewHorizonLabel(horizon: ReviewHorizon): string {
  switch (horizon) {
    case 'weekly':
      return 'Weekly'
    case 'monthly':
      return 'Monthly'
    case 'quarterly':
      return 'Quarterly'
    case 'yearly':
      return 'Yearly'
  }
}
