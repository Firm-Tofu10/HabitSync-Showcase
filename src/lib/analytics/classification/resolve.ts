import { lookupCuratedCategory } from './curated-map'
import { classifyScenarioByKeywords } from './rules'
import type { ScenarioClassification } from './types'

type ScenarioClassificationInput = {
  scenarioId: string
  scenarioName: string
}

/**
 * Resolve scenario category at read time (no DB persistence).
 *
 * Resolution order:
 * 1. Curated exact match
 * 2. Rule-based keyword classifier
 * 3. Unknown fallback
 *
 * Future: insert user override lookup before step 1:
 *   const override = userOverrides.get(scenarioId)
 *   if (override) return { ..., category: override, source: 'user' }
 */
export function resolveScenarioClassification(
  input: ScenarioClassificationInput
): ScenarioClassification {
  const curated = lookupCuratedCategory(input.scenarioName)
  if (curated) {
    return {
      scenarioId: input.scenarioId,
      scenarioName: input.scenarioName,
      category: curated,
      source: 'curated',
    }
  }

  const ruleCategory = classifyScenarioByKeywords(input.scenarioName)
  if (ruleCategory !== 'unknown') {
    return {
      scenarioId: input.scenarioId,
      scenarioName: input.scenarioName,
      category: ruleCategory,
      source: 'rule',
    }
  }

  return {
    scenarioId: input.scenarioId,
    scenarioName: input.scenarioName,
    category: 'unknown',
    source: 'unknown',
  }
}

/**
 * Classify many scenarios at runtime for batch UI/analytics use.
 * Prefer memoizing results per habit load rather than persisting to DB.
 */
export function classifyScenariosAtRuntime(
  scenarios: ScenarioClassificationInput[]
): ScenarioClassification[] {
  return scenarios.map((scenario) => resolveScenarioClassification(scenario))
}

/**
 * Build a scenarioId → classification lookup for UI sections.
 */
export function buildScenarioClassificationIndex(
  scenarios: ScenarioClassificationInput[]
): Map<string, ScenarioClassification> {
  return new Map(
    classifyScenariosAtRuntime(scenarios).map((classification) => [
      classification.scenarioId,
      classification,
    ])
  )
}
