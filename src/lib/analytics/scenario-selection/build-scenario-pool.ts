import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import { CATEGORY_SCENARIO_POOL_CATALOG, TIER_PRIORITY } from './pool-catalog'
import type { ScenarioPool, ScenarioPoolEntry, ScenarioPoolTier } from './types'

function uniqueScenarioNames(names: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []

  for (const name of names) {
    const trimmed = name.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }

  return result
}

function entryKey(entry: ScenarioPoolEntry): string {
  return `${entry.tier}:${entry.scenarioName}`
}

function appendEntry(entries: ScenarioPoolEntry[], entry: ScenarioPoolEntry): void {
  if (entries.some((existing) => entryKey(existing) === entryKey(entry))) {
    return
  }
  entries.push(entry)
}

function catalogEntriesForCategory(
  category: ScenarioCategory
): ScenarioPoolEntry[] {
  const catalog = CATEGORY_SCENARIO_POOL_CATALOG[category] ?? {}
  const entries: ScenarioPoolEntry[] = []

  for (const [tier, scenarios] of Object.entries(catalog) as [
    ScenarioPoolTier,
    readonly string[],
  ][]) {
    for (const scenarioName of scenarios ?? []) {
      appendEntry(entries, {
        scenarioName,
        tier,
        source: 'catalog',
      })
    }
  }

  return entries
}

/**
 * Build a scenario pool for a category, merging catalog tiers with
 * recommendation-supplied scenario names.
 */
export function buildScenarioPool(
  category: ScenarioCategory,
  recommendationScenarios: string[]
): ScenarioPool {
  const entries = catalogEntriesForCategory(category)

  for (const scenarioName of uniqueScenarioNames(recommendationScenarios)) {
    const alreadyListed = entries.some(
      (entry) => entry.scenarioName === scenarioName
    )
    if (alreadyListed) continue

    const resolved = resolveScenarioClassification({
      scenarioId: scenarioName,
      scenarioName,
    })

    appendEntry(entries, {
      scenarioName,
      tier: resolved.category === category ? 'primary' : 'secondary',
      source: 'recommendation',
    })
  }

  entries.sort((a, b) => {
    const tierDiff = TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier]
    if (tierDiff !== 0) return tierDiff
    return a.scenarioName.localeCompare(b.scenarioName)
  })

  return {
    poolId: `${category}-pool`,
    category,
    entries,
  }
}
