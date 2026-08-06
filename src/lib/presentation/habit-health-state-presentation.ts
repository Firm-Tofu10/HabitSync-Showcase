/**
 * Canonical Habit Health state → user-facing labels.
 * Presentation-only — does not evaluate Health.
 */
import type { HealthState } from '@/lib/health/types'

const HABIT_HEALTH_STATE_LABELS: Record<HealthState, string> = {
  THRIVING: 'Strong',
  STABLE: 'Healthy',
  AT_RISK: 'Needs Attention',
  DECLINING: 'Needs Attention',
  CRITICAL: 'Needs Attention',
}

/** User-facing Habit Health band for a Health engine state enum. */
export function presentHabitHealthStateLabel(healthState: HealthState): string {
  return HABIT_HEALTH_STATE_LABELS[healthState]
}
