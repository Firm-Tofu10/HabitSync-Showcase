import { lookupCuratedCategory } from './curated-map'
import { scenarioClassificationKey } from './normalize'
import type { ScenarioCategory } from './types'

/**
 * Keyword rules applied to normalized scenario names (longest keywords first).
 *
 * Priority when multiple categories match: return `mixed`.
 * Single match: return that category.
 * No match: return `unknown`.
 *
 * Rule order (first match still collects all matches):
 * 1. movement → mixed
 * 2. strafing / strafe → movement
 * 3. tracking → tracking
 * 4. switch → switching
 * 5. clicking → clicking
 * 6. click → clicking
 * 7. flick → clicking
 * 8. frenzy → clicking
 * 9. wall → clicking
 * 10. dodge → tracking
 * 11. aiming → tracking
 */
const KEYWORD_CATEGORY_RULES: ReadonlyArray<{
  keyword: string
  category: ScenarioCategory
}> = [
  { keyword: 'movement', category: 'mixed' },
  { keyword: 'strafing', category: 'movement' },
  { keyword: 'strafe', category: 'movement' },
  { keyword: 'tracking', category: 'tracking' },
  { keyword: 'switch', category: 'switching' },
  { keyword: 'clicking', category: 'clicking' },
  { keyword: 'click', category: 'clicking' },
  { keyword: 'flick', category: 'clicking' },
  { keyword: 'frenzy', category: 'clicking' },
  { keyword: 'wall', category: 'clicking' },
  { keyword: 'dodge', category: 'tracking' },
  { keyword: 'aiming', category: 'tracking' },
]

/** Match keyword rules against a normalized scenario name key. */
export function classifyScenarioByKeywords(name: string): ScenarioCategory {
  const key = scenarioClassificationKey(name)
  const matchedCategories = new Set<ScenarioCategory>()

  for (const rule of KEYWORD_CATEGORY_RULES) {
    if (key.includes(rule.keyword)) {
      matchedCategories.add(rule.category)
    }
  }

  if (matchedCategories.size === 0) {
    return 'unknown'
  }

  if (matchedCategories.size === 1) {
    return matchedCategories.values().next().value!
  }

  return 'mixed'
}

/**
 * Classify a scenario name using curated matches first, then keyword rules.
 * Used for tests and as the rule-engine half of resolution.
 */
export function classifyScenarioByRules(name: string): ScenarioCategory {
  const curated = lookupCuratedCategory(name)
  if (curated) {
    return curated
  }

  return classifyScenarioByKeywords(name)
}
