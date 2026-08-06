/**
 * Maps Kovaaks CSV fields to canonical HabitSync metric names (`metrics.name`).
 * Parser applies summary mappings; computed metrics are handled in parser.ts.
 */

/** Summary-block field label → `metrics.name` */
export const KOVAAKS_SUMMARY_FIELD_MAP: Record<string, string> = {
  Score: 'Score',
  Kills: 'Kills',
  'Miss Count': 'Misses',
}

/** Summary fields required for a successful parse. */
export const KOVAAKS_REQUIRED_SUMMARY_FIELDS = [
  'Score',
  'Kills',
  'Hit Count',
  'Miss Count',
  'Scenario',
  'Hash',
] as const

/**
 * Metric names that must exist on the target habit before import.
 * Validated by metric-resolver during import preflight.
 */
export const KOVAAKS_REQUIRED_METRICS = [
  'Accuracy',
  'Score',
  'Kills',
  'Misses',
] as const

/** Metric computed by the parser from summary shot counts, not a summary key. */
export const KOVAAKS_COMPUTED_METRICS = ['Accuracy'] as const

export type KovaaksRequiredMetric = (typeof KOVAAKS_REQUIRED_METRICS)[number]

/** All metric names this adapter produces in v1. */
export function getKovaaksMetricNames(): string[] {
  return [...KOVAAKS_REQUIRED_METRICS]
}

/** Resolve a Kovaaks summary field label to a HabitSync metric name, if mapped. */
export function mapKovaaksSummaryField(fieldLabel: string): string | undefined {
  return KOVAAKS_SUMMARY_FIELD_MAP[fieldLabel]
}

/** Accuracy as a percentage from Kovaaks summary shot counts. */
export function computeKovaaksAccuracy(
  hitCount: number,
  missCount: number
): number {
  const total = hitCount + missCount
  if (total === 0) {
    throw new Error('Cannot compute Accuracy: Hit Count + Miss Count is 0')
  }

  return Math.round((hitCount / total) * 100 * 10_000) / 10_000
}
