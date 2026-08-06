import type { TrendDirection } from '@/lib/analytics/types'

import type { VisualizationConfidence, VisualizationTrend } from '../types/common'

/**
 * Map the analytics `TrendDirection` union onto the UI-facing
 * `VisualizationTrend`. Pure mapping — no thresholds, no recalculation.
 */
export function mapTrendDirection(
  direction: TrendDirection | null | undefined
): VisualizationTrend {
  switch (direction) {
    case 'improving':
      return 'up'
    case 'declining':
      return 'down'
    case 'stable':
      return 'flat'
    default:
      return 'unknown'
  }
}

/** Map archetype current-form `up | flat | down` onto `VisualizationTrend`. */
export function mapUpFlatDown(
  direction: 'up' | 'flat' | 'down' | null | undefined
): VisualizationTrend {
  switch (direction) {
    case 'up':
      return 'up'
    case 'down':
      return 'down'
    case 'flat':
      return 'flat'
    default:
      return 'unknown'
  }
}

/** Pass-through mapping for confidence scales that already share literals. */
export function mapConfidence(
  confidence: 'low' | 'medium' | 'high' | null | undefined
): VisualizationConfidence {
  return confidence === 'high' || confidence === 'medium' ? confidence : 'low'
}
