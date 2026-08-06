import { TREND_WINDOW_SIZE } from '@/lib/analytics/trend-core'

/** Rolling window for Recent Records. */
export const RECENT_RECORD_WINDOW_DAYS = 30

/** Alias for documentation — same constant as trend window. */
export const RECENT_RECORDS_WINDOW_DAYS = RECENT_RECORD_WINDOW_DAYS

/** Reuses scenario/category trend last-N window for Current Form. */
export const CURRENT_FORM_WINDOW_SIZE = TREND_WINDOW_SIZE

export const NEAR_PEAK_GAP_THRESHOLD = -5
export const BELOW_BASELINE_GAP_THRESHOLD = -10

export const PRIMARY_OVERVIEW_METRICS = ['Score', 'Accuracy'] as const
