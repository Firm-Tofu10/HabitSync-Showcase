import {
  isDisplayableScenarioCategory,
  resolveScenarioClassification,
} from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification'
import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'

import { SCENARIO_CATEGORY_WEIGHTS } from './category-weights'
import type { CategoryWeightMap, ScenarioAttribution } from './types'

/** Tolerance when checking that a weight map sums to 1.0. */
export const WEIGHT_SUM_EPSILON = 1e-6

/**
 * Fallback attribution for scenarios not present in the config table.
 * Preserves the historical "Mixed 1.0" behavior for unknown scenarios.
 */
export const FALLBACK_ATTRIBUTION: CategoryWeightMap = { mixed: 1 }

/** Sum of all category weights in a map. */
export function sumWeights(weights: CategoryWeightMap): number {
  return Object.values(weights).reduce<number>((total, value) => total + (value ?? 0), 0)
}

/** True when a weight map has positive weights summing to ~1.0. */
export function isNormalizedWeightMap(weights: CategoryWeightMap): boolean {
  const values = Object.values(weights)
  if (values.length === 0) {
    return false
  }
  if (values.some((value) => (value ?? 0) < 0)) {
    return false
  }
  return Math.abs(sumWeights(weights) - 1) <= WEIGHT_SUM_EPSILON
}

/**
 * Return a copy of `weights` rescaled so its values sum to exactly 1.0.
 * Defensive — config is expected to be normalized already, but this guards
 * against hand-edit drift. Non-positive/empty maps return the fallback.
 */
export function normalizeWeights(weights: CategoryWeightMap): CategoryWeightMap {
  const total = sumWeights(weights)
  if (total <= 0) {
    return { ...FALLBACK_ATTRIBUTION }
  }
  if (Math.abs(total - 1) <= WEIGHT_SUM_EPSILON) {
    return { ...weights }
  }

  const normalized: CategoryWeightMap = {}
  for (const [category, value] of Object.entries(weights)) {
    if (value && value > 0) {
      normalized[category as ScenarioCategory] = value / total
    }
  }
  return normalized
}

/** Real, single-skill categories (everything displayable except the Mixed bucket). */
function isRealSkillCategory(category: ScenarioCategory): boolean {
  return isDisplayableScenarioCategory(category) && category !== 'mixed'
}

/**
 * Resolve fractional category attribution for a scenario.
 *
 * Resolution order:
 *   1. Explicit config weight map (single- or multi-skill) — used verbatim.
 *   2. Existing keyword/curated classifier (`resolveScenarioClassification`):
 *      if it identifies a real single skill, attribute 100% to it. This is the
 *      key fix — without it every non-curated scenario collapsed to Mixed even
 *      when the classifier could recognize it (e.g. a "Flick" clicking scenario).
 *   3. Fallback `{ mixed: 1 }` — ONLY for genuinely mixed/unknown scenarios that
 *      have neither a weight map nor a single-skill classification.
 *
 * Always returns a normalized weight map.
 */
export function attributeScenario(scenarioName: string | null | undefined): ScenarioAttribution {
  if (!scenarioName) {
    return { scenarioName: '', weights: { ...FALLBACK_ATTRIBUTION }, source: 'fallback' }
  }

  const configured = SCENARIO_CATEGORY_WEIGHTS[scenarioClassificationKey(scenarioName)]
  if (configured) {
    return { scenarioName, weights: normalizeWeights(configured), source: 'config' }
  }

  const { category } = resolveScenarioClassification({
    scenarioId: scenarioName,
    scenarioName,
  })
  if (isRealSkillCategory(category)) {
    return { scenarioName, weights: { [category]: 1 }, source: 'classifier' }
  }

  return { scenarioName, weights: { ...FALLBACK_ATTRIBUTION }, source: 'fallback' }
}
