import { getScenarioFatigueCost } from '@/lib/analytics/coaching-prescription/fatigue-cost'
import { fatigueRank } from '@/lib/analytics/coaching-prescription/sequence-prescriptions'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { PrescriptionModifier } from '@/lib/analytics/recommendation-translation/types'
import type { TrainingIntent } from '@/lib/training-intent/types'

import { INTENT_POOL_TIERS, TIER_PRIORITY } from './pool-catalog'
import type {
  ScenarioPool,
  ScenarioPoolEntry,
  ScenarioPoolTier,
  ScenarioSelection,
} from './types'

export const DETERMINISTIC_SELECTION_STRATEGY_ID = 'deterministic-tier-rotation'

export type SelectScenarioInput = {
  pool: ScenarioPool
  intent: TrainingIntent
  prescriptionModifier?: PrescriptionModifier
  logs?: LogDisplayRecord[]
  referenceDate?: string
}

function getLogDate(log: LogDisplayRecord): string {
  return log.date
}

function scenarioCategory(scenarioName: string): ScenarioCategory {
  return resolveScenarioClassification({
    scenarioId: scenarioName,
    scenarioName,
  }).category
}

function countCategorySessions(
  logs: LogDisplayRecord[],
  category: ScenarioCategory
): number {
  return logs.filter((log) => {
    if (!log.scenarioName) return false
    return scenarioCategory(log.scenarioName) === category
  }).length
}

function lastPlayedScenarioInCategory(
  logs: LogDisplayRecord[],
  category: ScenarioCategory
): string | null {
  const categoryLogs = logs
    .filter((log) => log.scenarioName && scenarioCategory(log.scenarioName) === category)
    .sort((a, b) => getLogDate(b).localeCompare(getLogDate(a)))

  return categoryLogs[0]?.scenarioName ?? null
}

function eligibleTiers(intent: TrainingIntent): Set<ScenarioPoolTier> {
  return new Set(INTENT_POOL_TIERS[intent])
}

function filterByIntentTiers(
  entries: ScenarioPoolEntry[],
  intent: TrainingIntent
): ScenarioPoolEntry[] {
  const allowed = eligibleTiers(intent)
  return entries.filter((entry) => allowed.has(entry.tier))
}

function filterByFatigueCap(
  entries: ScenarioPoolEntry[],
  modifier?: PrescriptionModifier
): ScenarioPoolEntry[] {
  if (!modifier?.maxFatigueCost) {
    return entries
  }

  const maxRank = fatigueRank(modifier.maxFatigueCost)
  const withinCap = entries.filter(
    (entry) => fatigueRank(getScenarioFatigueCost(entry.scenarioName)) <= maxRank
  )

  return withinCap.length > 0 ? withinCap : entries
}

function sortEntriesDeterministic(entries: ScenarioPoolEntry[]): ScenarioPoolEntry[] {
  return [...entries].sort((a, b) => {
    const tierDiff = TIER_PRIORITY[a.tier] - TIER_PRIORITY[b.tier]
    if (tierDiff !== 0) return tierDiff
    return a.scenarioName.localeCompare(b.scenarioName)
  })
}

function avoidImmediateRepeat(
  entries: ScenarioPoolEntry[],
  lastPlayed: string | null
): ScenarioPoolEntry[] {
  if (!lastPlayed || entries.length <= 1) {
    return entries
  }

  const withoutLast = entries.filter((entry) => entry.scenarioName !== lastPlayed)
  return withoutLast.length > 0 ? withoutLast : entries
}

/**
 * Deterministic scenario pick from a pool — no randomization.
 * Rotation index = category session count mod pool size.
 */
export function selectScenarioFromPool(input: SelectScenarioInput): ScenarioSelection {
  const logs = input.logs ?? []
  const category = input.pool.category

  let eligible = filterByIntentTiers(input.pool.entries, input.intent)
  eligible = filterByFatigueCap(eligible, input.prescriptionModifier)
  eligible = sortEntriesDeterministic(eligible)

  if (eligible.length === 0) {
    const fallback = sortEntriesDeterministic(input.pool.entries)[0]
    const scenarioName = fallback?.scenarioName ?? 'Tile Frenzy Mini'

    return {
      selectedScenario: scenarioName,
      tier: fallback?.tier ?? 'primary',
      poolId: input.pool.poolId,
      alternatives: [],
      selectionReason: 'Fallback — no eligible pool members after filters.',
    }
  }

  eligible = avoidImmediateRepeat(
    eligible,
    lastPlayedScenarioInCategory(logs, category)
  )

  const rotationIndex =
    countCategorySessions(logs, category) % eligible.length
  const chosen = eligible[rotationIndex]!
  const alternatives = eligible
    .filter((entry) => entry.scenarioName !== chosen.scenarioName)
    .map((entry) => entry.scenarioName)

  return {
    selectedScenario: chosen.scenarioName,
    tier: chosen.tier,
    poolId: input.pool.poolId,
    alternatives,
    selectionReason: `Deterministic rotation (index ${rotationIndex} of ${eligible.length}) from ${chosen.tier} tier.`,
  }
}
