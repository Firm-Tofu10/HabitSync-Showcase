/**
 * Canonical Expectation / Habit Day health state → user-facing labels.
 * Presentation-only — does not evaluate expectations or Habit Day requirements.
 */
import type { ExpectationHealthState } from '@/lib/health/expectation-health'

import { PRESENTATION_TERMINOLOGY } from './terminology'

const EXPECTATION_HEALTH_STATE_LABELS: Record<ExpectationHealthState, string> = {
  satisfied: PRESENTATION_TERMINOLOGY.completedToday,
  healthy_progress: 'In Progress',
  not_due_yet: 'Not Due',
  missed: 'Missed',
  impossible: 'Unavailable',
  unknown: 'Unknown',
}

/** User-facing Habit Day / expectation status for an ExpectationHealthState enum. */
export function presentExpectationHealthStateLabel(state: ExpectationHealthState): string {
  return EXPECTATION_HEALTH_STATE_LABELS[state]
}
