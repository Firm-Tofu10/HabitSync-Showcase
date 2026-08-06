import type { ScenarioCategory } from './types'
import { scenarioClassificationKey } from './normalize'

/**
 * Curated category for each scenario in the imported Kovaaks corpus (33 scenarios).
 * Keys use normalized scenario names (trim, collapse whitespace, lowercase).
 *
 * Production may contain additional scenarios; those fall through to rule matching.
 */
export const CURATED_SCENARIO_CATEGORIES: Readonly<
  Record<string, ScenarioCategory>
> = {
  [scenarioClassificationKey('1wall6targets TE')]: 'clicking',
  [scenarioClassificationKey('1wall6targets TE Small')]: 'clicking',
  [scenarioClassificationKey('Air Dodge')]: 'tracking',
  [scenarioClassificationKey('Air Tracking 180')]: 'tracking',
  [scenarioClassificationKey('Bounce 180 Tracking')]: 'tracking',
  [scenarioClassificationKey('CB EvoClick Easy')]: 'clicking',
  [scenarioClassificationKey('CB FiveClick Easy')]: 'clicking',
  [scenarioClassificationKey('CB ThreeClick Easy')]: 'clicking',
  [scenarioClassificationKey('Clicking 3 Wide')]: 'clicking',
  [scenarioClassificationKey('Clicking Bounce')]: 'mixed',
  [scenarioClassificationKey('Clicking Dodgy')]: 'clicking',
  [scenarioClassificationKey('Clicking Static 5')]: 'clicking',
  [scenarioClassificationKey('fuglaaXYShortstrafes')]: 'movement',
  [scenarioClassificationKey('Ground Tracking')]: 'tracking',
  [scenarioClassificationKey('iiTzTimmy - 3 Tile Jumbo Tile Frenzy')]: 'clicking',
  [scenarioClassificationKey('iiTzTimmy - Ascended Tracking 90')]: 'tracking',
  [scenarioClassificationKey('iiTzTimmy - Ascended Tracking 90 Invincible')]:
    'tracking',
  [scenarioClassificationKey('iiTzTimmy - Smoothbot Switch Robots')]:
    'switching',
  [scenarioClassificationKey('iiTzTimmy - Tile Frenzy')]: 'clicking',
  [scenarioClassificationKey('iiTzTimmy - Tile Frenzy 180 Strafing 400Prct Track')]:
    'mixed',
  [scenarioClassificationKey('KovaaKs Sandbox Intro Scenario')]: 'unknown',
  [scenarioClassificationKey('Movement Clicking Bounce')]: 'mixed',
  [scenarioClassificationKey('Movement Tracking')]: 'mixed',
  [scenarioClassificationKey('Pokeball Frenzy Auto Small')]: 'clicking',
  [scenarioClassificationKey('Reflex Flick - Fair')]: 'clicking',
  [scenarioClassificationKey('Smooth Tracking')]: 'tracking',
  [scenarioClassificationKey('Smooth Vertical Tracking')]: 'tracking',
  [scenarioClassificationKey('Switching Humanoid')]: 'switching',
  [scenarioClassificationKey('Switching Spheres')]: 'switching',
  [scenarioClassificationKey('Target Switching 360 Thin')]: 'switching',
  [scenarioClassificationKey('Thin Aiming Long')]: 'tracking',
  [scenarioClassificationKey('Thin Aiming Short')]: 'tracking',
  [scenarioClassificationKey('Tile Frenzy Mini')]: 'clicking',
}

/** Human-readable scenario names covered by the curated map. */
export const CURATED_IMPORTED_SCENARIO_NAMES = [
  '1wall6targets TE',
  '1wall6targets TE Small',
  'Air Dodge',
  'Air Tracking 180',
  'Bounce 180 Tracking',
  'CB EvoClick Easy',
  'CB FiveClick Easy',
  'CB ThreeClick Easy',
  'Clicking 3 Wide',
  'Clicking Bounce',
  'Clicking Dodgy',
  'Clicking Static 5',
  'fuglaaXYShortstrafes',
  'Ground Tracking',
  'iiTzTimmy - 3 Tile Jumbo Tile Frenzy',
  'iiTzTimmy - Ascended Tracking 90',
  'iiTzTimmy - Ascended Tracking 90 Invincible',
  'iiTzTimmy - Smoothbot Switch Robots',
  'iiTzTimmy - Tile Frenzy',
  'iiTzTimmy - Tile Frenzy 180 Strafing 400Prct Track',
  'KovaaKs Sandbox Intro Scenario',
  'Movement Clicking Bounce',
  'Movement Tracking',
  'Pokeball Frenzy Auto Small',
  'Reflex Flick - Fair',
  'Smooth Tracking',
  'Smooth Vertical Tracking',
  'Switching Humanoid',
  'Switching Spheres',
  'Target Switching 360 Thin',
  'Thin Aiming Long',
  'Thin Aiming Short',
  'Tile Frenzy Mini',
] as const

/** Lookup curated category by scenario name; null when not in the curated map. */
export function lookupCuratedCategory(name: string): ScenarioCategory | null {
  return CURATED_SCENARIO_CATEGORIES[scenarioClassificationKey(name)] ?? null
}
