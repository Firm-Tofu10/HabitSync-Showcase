import {
  CURATED_SCENARIO_CATEGORIES,
} from '@/lib/analytics/classification'
import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'

import type { CategoryWeightMap } from './types'

/**
 * Weighted Category Attribution — configuration data (Analytics Engine V2).
 *
 * Every scenario contributes fractional weights to one or more categories,
 * replacing the coarse single "Mixed" bucket for known scenarios. This is
 * plain, editable configuration — NOT AI/ML classification.
 *
 * Two sources are merged into the default table (see `buildDefaultWeights`):
 *   1. Single-category scenarios are seeded from the existing curated
 *      classification map (`CURATED_SCENARIO_CATEGORIES`) as `{ category: 1 }`,
 *      so the two tables never drift apart for pure scenarios.
 *   2. Multi-skill scenarios are authored by hand in `WEIGHTED_SCENARIO_OVERRIDES`
 *      below. These are the scenarios that used to collapse to "Mixed".
 *
 * Editing rules:
 *   - Keys are human-readable scenario names (normalized internally).
 *   - Each weight map MUST sum to 1.0 (validated in tests via `isNormalizedWeightMap`).
 *   - To add/adjust a scenario, edit `WEIGHTED_SCENARIO_OVERRIDES`.
 */
export const WEIGHTED_SCENARIO_OVERRIDES: Readonly<Record<string, CategoryWeightMap>> = {
  // Clicking with a light strafe/reposition component.
  'Clicking Bounce': { clicking: 0.7, movement: 0.3 },
  // Tile Frenzy (clicking) performed while strafing (movement) with tracking bots.
  'iiTzTimmy - Tile Frenzy 180 Strafing 400Prct Track': {
    clicking: 0.4,
    tracking: 0.4,
    movement: 0.2,
  },
  // Even split of movement and clicking.
  'Movement Clicking Bounce': { movement: 0.5, clicking: 0.5 },
  // Even split of movement and tracking.
  'Movement Tracking': { movement: 0.5, tracking: 0.5 },
}

function buildDefaultWeights(): Record<string, CategoryWeightMap> {
  const table: Record<string, CategoryWeightMap> = {}

  // 1. Seed single-category scenarios from the curated classification map.
  for (const [key, category] of Object.entries(CURATED_SCENARIO_CATEGORIES)) {
    if (category === 'unknown') {
      continue
    }
    table[key] = { [category]: 1 }
  }

  // 2. Overlay hand-authored multi-skill weights (these win over the seed).
  for (const [name, weights] of Object.entries(WEIGHTED_SCENARIO_OVERRIDES)) {
    table[scenarioClassificationKey(name)] = weights
  }

  return table
}

/**
 * Default scenario → category-weight table, keyed by normalized scenario name.
 *
 * Scenarios absent from this table fall back to `{ mixed: 1 }` (see
 * `attribution-engine.ts`), preserving the historical "Mixed" behavior for
 * anything unknown while known scenarios get real fractional attribution.
 */
export const SCENARIO_CATEGORY_WEIGHTS: Readonly<Record<string, CategoryWeightMap>> =
  buildDefaultWeights()
