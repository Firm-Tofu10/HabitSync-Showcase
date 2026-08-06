import type { SteppedQuickLoggerStep } from '@/components/logging/stepped-quick-logger.types'

/** Quick-select hour presets for Sleep logging (presentation config). */
export const SLEEP_QUICK_LOG_HOURS = [6, 7, 7.5, 8, 9] as const

export const SLEEP_CUSTOM_HOURS_DEFAULT = 7.5

/** Stepped quick-log values — one tap commits (matches Water pattern). */
export const SLEEP_STEPPED_QUICK_LOG_HOURS: readonly SteppedQuickLoggerStep[] = [
  { value: 6 },
  { value: 7 },
  { value: 7.5, label: '7.5' },
  { value: 8 },
  { value: 9 },
]
