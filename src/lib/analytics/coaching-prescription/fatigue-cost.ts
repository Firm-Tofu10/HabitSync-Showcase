import { resolveScenarioClassification } from '@/lib/analytics/classification'
import { scenarioClassificationKey } from '@/lib/analytics/classification/normalize'

import type { FatigueCost } from './types'

/**
 * Static fatigue cost per scenario (not computed from session data).
 * Unknown scenarios fall back to category defaults in build-prescriptions.
 */
export const SCENARIO_FATIGUE_COST: Readonly<Record<string, FatigueCost>> = {
  [scenarioClassificationKey('Tile Frenzy Mini')]: 'LOW',
  [scenarioClassificationKey('Clicking Bounce')]: 'LOW',
  [scenarioClassificationKey('CB ThreeClick Easy')]: 'LOW',
  [scenarioClassificationKey('CB FiveClick Easy')]: 'LOW',
  [scenarioClassificationKey('CB EvoClick Easy')]: 'LOW',
  [scenarioClassificationKey('Clicking Static 5')]: 'LOW',
  [scenarioClassificationKey('Pokeball Frenzy Auto Small')]: 'LOW',
  [scenarioClassificationKey('Reflex Flick - Fair')]: 'LOW',
  [scenarioClassificationKey('Target Switching 360')]: 'MEDIUM',
  [scenarioClassificationKey('Target Switching 360 Thin')]: 'MEDIUM',
  [scenarioClassificationKey('iiTzTimmy - Smoothbot Switch Robots')]: 'MEDIUM',
  [scenarioClassificationKey('Switching Humanoid')]: 'MEDIUM',
  [scenarioClassificationKey('Switching Spheres')]: 'MEDIUM',
  [scenarioClassificationKey('Movement Clicking Bounce')]: 'MEDIUM',
  [scenarioClassificationKey('Movement Tracking')]: 'MEDIUM',
  [scenarioClassificationKey('Smooth Tracking')]: 'HIGH',
  [scenarioClassificationKey('Smooth Vertical Tracking')]: 'HIGH',
  [scenarioClassificationKey('Thin Aiming Long')]: 'HIGH',
  [scenarioClassificationKey('Thin Aiming Short')]: 'HIGH',
  [scenarioClassificationKey('Air Dodge')]: 'HIGH',
  [scenarioClassificationKey('Air Tracking 180')]: 'HIGH',
  [scenarioClassificationKey('Ground Tracking')]: 'HIGH',
  [scenarioClassificationKey('Bounce 180 Tracking')]: 'HIGH',
  [scenarioClassificationKey('fuglaaXYShortstrafes')]: 'HIGH',
  [scenarioClassificationKey('iiTzTimmy - Ascended Tracking 90')]: 'HIGH',
  [scenarioClassificationKey('iiTzTimmy - Ascended Tracking 90 Invincible')]: 'HIGH',
}

const CATEGORY_FATIGUE_COST_DEFAULT: Record<
  ReturnType<typeof resolveScenarioClassification>['category'],
  FatigueCost
> = {
  clicking: 'LOW',
  switching: 'MEDIUM',
  tracking: 'HIGH',
  movement: 'HIGH',
  mixed: 'MEDIUM',
  unknown: 'MEDIUM',
}

export function getScenarioFatigueCost(scenarioName: string): FatigueCost {
  const curated = SCENARIO_FATIGUE_COST[scenarioClassificationKey(scenarioName)]
  if (curated) {
    return curated
  }

  const { category } = resolveScenarioClassification({
    scenarioId: scenarioName,
    scenarioName,
  })

  return CATEGORY_FATIGUE_COST_DEFAULT[category]
}

export function formatFatigueCostLabel(cost: FatigueCost): string {
  return cost
}
