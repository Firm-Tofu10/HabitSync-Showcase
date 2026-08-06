import type { ScenarioCategory } from '@/lib/analytics/classification'

/**
 * Fractional category weights for a single scenario.
 *
 * Values should sum to 1.0 (enforced/normalized by the attribution engine).
 * Example: `{ clicking: 0.8, switching: 0.2 }`.
 */
export type CategoryWeightMap = Partial<Record<ScenarioCategory, number>>

/** Where a scenario's weights came from. */
export type AttributionSource = 'config' | 'classifier' | 'fallback'

/** Resolved attribution for one scenario. */
export type ScenarioAttribution = {
  scenarioName: string
  weights: CategoryWeightMap
  source: AttributionSource
}
