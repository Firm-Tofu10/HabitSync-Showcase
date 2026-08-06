import type { SteppedQuickLoggerStep } from '@/components/logging/stepped-quick-logger.types'

/** Default stepped quick-log values for Water Intake (presentation config). */
export const WATER_STEPPED_QUICK_LOG_STEPS_OZ: readonly SteppedQuickLoggerStep[] = [
  { value: 8, label: '8' },
  { value: 12, label: '12' },
  { value: 16, label: '16' },
  { value: 20, label: '20' },
  { value: 24, label: '24' },
  { value: 32, label: '32' },
]
