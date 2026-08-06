import { getScenarioFatigueCost } from '@/lib/analytics/coaching-prescription/fatigue-cost'
import type { FatigueCost } from '@/lib/analytics/coaching-prescription/types'
import { fatigueRank } from '@/lib/analytics/coaching-prescription/sequence-prescriptions'

export function rankScenarioByFatigue(scenario: string): number {
  return fatigueRank(getScenarioFatigueCost(scenario))
}

/**
 * Reorder scenarios so lower-fatigue options appear first.
 * Optionally drop scenarios above maxFatigueCost.
 */
export function preferScenariosByFatigue(
  scenarios: string[],
  maxFatigueCost?: FatigueCost
): string[] {
  const sorted = [...scenarios].sort(
    (a, b) => rankScenarioByFatigue(a) - rankScenarioByFatigue(b)
  )

  if (!maxFatigueCost) {
    return sorted
  }

  const maxRank = fatigueRank(maxFatigueCost)
  const withinCap = sorted.filter(
    (scenario) => rankScenarioByFatigue(scenario) <= maxRank
  )

  return withinCap.length > 0 ? withinCap : sorted.slice(0, 1)
}
