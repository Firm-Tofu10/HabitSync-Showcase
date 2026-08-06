import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { presentHabitHealthStateLabel } from '@/lib/presentation/habit-health-state-presentation'

/**
 * Presentation-only Habit Health labels.
 * Consumes existing `HabitPlatformSummary` — does not evaluate health.
 *
 * Presentation Language Contract: Coaching never replaces Health.
 * Band labels come from {@link presentHabitHealthStateLabel} only.
 */
export function presentHabitHealthLabel(summary: HabitPlatformSummary): string {
  const baseLabel = presentHabitHealthStateLabel(summary.habitHealth.healthState)
  const confidenceLevel = summary.habitHealth.confidenceLevel

  if (
    (baseLabel === 'Healthy' || baseLabel === 'Strong') &&
    (confidenceLevel === 'low' || confidenceLevel === 'building')
  ) {
    return `${baseLabel} (Low Confidence)`
  }

  return baseLabel
}

export function presentHabitHealthLabelColor(summary: HabitPlatformSummary): string {
  switch (summary.habitHealth.healthState) {
    case 'THRIVING':
      return '#16a34a'
    case 'STABLE':
      return '#2563eb'
    case 'AT_RISK':
      return '#d97706'
    case 'DECLINING':
    case 'CRITICAL':
      return '#dc2626'
    default:
      return 'var(--muted-foreground)'
  }
}
