import type { FormStatus } from '@/lib/performance/types'

import { PRESENTATION_TERMINOLOGY } from './terminology'

/**
 * Presentation-only Current Form vocabulary.
 * Maps Performance Engine `FormStatus` enums — does not change classification.
 *
 * Confidence gating thresholds: [metric-audit.md](../../../docs/metric-audit.md).
 */
export type FormStatusPresentation = {
  label: string
  description: string
}

/** Metric-audit Low band — prefer "Baseline forming" over comparative Form labels. */
export const FORM_BASELINE_FORMING_MAX_SAMPLES = 4
/** Metric-audit Medium band — qualify comparative labels as early signal. */
export const FORM_EARLY_SIGNAL_MAX_SAMPLES = 19

export type PresentFormStatusOptions = {
  /** Performance sample count when known — gates comparative Form copy only. */
  sampleCount?: number
}

const FORM_STATUS_PRESENTATION: Record<FormStatus, FormStatusPresentation> = {
  NEAR_PEAK: {
    label: 'Peak',
    description: 'Near the top of your recent performance.',
  },
  ABOVE_BASELINE: {
    label: 'Strong',
    description: 'Above your normal performance trend.',
  },
  STABLE: {
    label: 'Expected',
    description: 'Performing within your normal range.',
  },
  RECOVERING: {
    label: 'Off Pace',
    description: 'Slightly below your normal performance trend.',
  },
  BELOW_BASELINE: {
    label: 'Underperforming',
    description:
      'Performance below your recent peak — not a Health or Consistency failure.',
  },
}

const DEFAULT_FORM_PRESENTATION: FormStatusPresentation = {
  label: 'Expected',
  description: 'Performing within your normal range.',
}

/** Comparative Form bands that need sample-size confidence gating. */
const COMPARATIVE_FORM_STATUSES = new Set<FormStatus>([
  'NEAR_PEAK',
  'ABOVE_BASELINE',
  'RECOVERING',
  'BELOW_BASELINE',
])

/** Legacy / alias strings that may still appear in presentation edges. */
const FORM_STATUS_ALIASES: Record<string, FormStatus> = {
  'Near Peak': 'NEAR_PEAK',
  Peak: 'NEAR_PEAK',
  'Above Baseline': 'ABOVE_BASELINE',
  Strong: 'ABOVE_BASELINE',
  Steady: 'STABLE',
  Stable: 'STABLE',
  Expected: 'STABLE',
  Recovering: 'RECOVERING',
  'Off Pace': 'RECOVERING',
  'Below Baseline': 'BELOW_BASELINE',
  Underperforming: 'BELOW_BASELINE',
}

function resolveFormStatus(
  status: FormStatus | string | null | undefined
): FormStatus | null {
  if (!status) return null
  if (status in FORM_STATUS_PRESENTATION) {
    return status as FormStatus
  }
  const alias = FORM_STATUS_ALIASES[String(status)]
  if (alias) return alias
  const upper = String(status).toUpperCase().replace(/\s+/g, '_')
  if (upper in FORM_STATUS_PRESENTATION) {
    return upper as FormStatus
  }
  return null
}

function withEarlySignal(
  presentation: FormStatusPresentation,
  sampleCount: number | undefined
): FormStatusPresentation {
  if (
    sampleCount == null ||
    sampleCount <= FORM_BASELINE_FORMING_MAX_SAMPLES ||
    sampleCount > FORM_EARLY_SIGNAL_MAX_SAMPLES
  ) {
    return presentation
  }
  return {
    ...presentation,
    description: `${presentation.description} Early signal (${sampleCount} sessions).`,
  }
}

/**
 * Map a Performance `FormStatus` (or known alias) to UI label + helper copy.
 * Optional sampleCount applies metric-audit confidence gating (presentation only).
 */
export function presentPerformanceFormStatus(
  status: FormStatus | string | null | undefined,
  options?: PresentFormStatusOptions
): FormStatusPresentation {
  const sampleCount = options?.sampleCount
  const resolved = resolveFormStatus(status)

  if (
    resolved &&
    COMPARATIVE_FORM_STATUSES.has(resolved) &&
    sampleCount != null &&
    sampleCount <= FORM_BASELINE_FORMING_MAX_SAMPLES
  ) {
    const sessions = sampleCount === 1 ? '1 session' : `${sampleCount} sessions`
    return {
      label: PRESENTATION_TERMINOLOGY.baselineForming,
      description: `${PRESENTATION_TERMINOLOGY.baselineForming} (${sessions}) — Form compares performance, not Health or Consistency.`,
    }
  }

  if (!status) {
    return DEFAULT_FORM_PRESENTATION
  }

  if (resolved) {
    return withEarlySignal(FORM_STATUS_PRESENTATION[resolved], sampleCount)
  }

  return {
    label: String(status).trim().replace(/_/g, ' '),
    description: 'Based on your recent performance trend.',
  }
}

/** Label-only helper for table cells and compact badges. */
export function formatPerformanceFormStatusLabel(
  status: FormStatus | string | null | undefined,
  options?: PresentFormStatusOptions
): string {
  if (status == null || status === '') {
    return '—'
  }
  return presentPerformanceFormStatus(status, options).label
}
