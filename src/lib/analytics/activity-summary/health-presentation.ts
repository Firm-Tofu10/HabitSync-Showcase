import type { FormStatus } from '@/lib/analytics/current-form'
import {
  presentPerformanceFormStatus,
  type PresentFormStatusOptions,
} from '@/lib/presentation/form-status-presentation'

import type { HealthStatusPresentation } from './types'

const PERFORMANCE_FORM_STATUSES = new Set<string>([
  'NEAR_PEAK',
  'ABOVE_BASELINE',
  'STABLE',
  'RECOVERING',
  'BELOW_BASELINE',
])

/**
 * Lifestyle / non-Performance form strings (Learning, Water display aliases).
 * Kept separate from Performance Current Form vocabulary.
 */
const LIFESTYLE_STATUS_PRESENTATION: Record<string, HealthStatusPresentation> = {
  Declining: {
    label: 'Declining',
    description: 'Recent performance decreasing.',
  },
  'On Track': {
    label: 'On Track',
    description: 'Consistent with recent behavior.',
  },
  ON_TRACK: {
    label: 'On Track',
    description: 'Consistent with recent behavior.',
  },
  BUILDING: {
    label: 'Building',
    description: 'Recent study volume is increasing.',
  },
  BUILDING_MOMENTUM: {
    label: 'Building Momentum',
    description: 'Recent study volume is increasing.',
  },
  STALLED: {
    label: 'Stalled',
    description: 'Recent activity has slowed — momentum needs attention.',
  },
  ACCELERATING: {
    label: 'Accelerating',
    description: 'Study pace is picking up week over week.',
  },
}

/**
 * User-friendly form-status labels and descriptions.
 * Performance FormStatus → Current Form v2 vocabulary via shared presentation mapper.
 * Presentation only — does not alter underlying status calculations.
 */
export function presentFormStatus(
  status: string | FormStatus | null | undefined,
  options?: PresentFormStatusOptions
): HealthStatusPresentation {
  if (!status) {
    return presentPerformanceFormStatus(null, options)
  }

  if (PERFORMANCE_FORM_STATUSES.has(String(status))) {
    return presentPerformanceFormStatus(status as FormStatus, options)
  }

  const lifestyle =
    LIFESTYLE_STATUS_PRESENTATION[String(status)] ??
    LIFESTYLE_STATUS_PRESENTATION[String(status).toUpperCase()]

  if (lifestyle) {
    return lifestyle
  }

  // Legacy Performance labels / aliases (e.g. "Recovering", "Steady").
  return presentPerformanceFormStatus(status, options)
}

/**
 * @deprecated Use `presentFormStatus` — retained for backward compatibility.
 * Name is historical; this maps **Form** status, not Habit Health.
 */
export function presentHealthStatus(
  status: string | FormStatus | null | undefined,
  options?: PresentFormStatusOptions
): HealthStatusPresentation {
  return presentFormStatus(status, options)
}
