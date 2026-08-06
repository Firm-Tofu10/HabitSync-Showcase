import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { TrainingIntent } from '@/lib/training-intent/types'

import type { ScenarioPoolTier } from './types'

/**
 * Static scenario pools per category and tier.
 * Architecture-only catalog — not tuned. Expand as imports and community packs grow.
 *
 * Movement example: recommendation stays "movement"; selection picks from pool.
 */
export const CATEGORY_SCENARIO_POOL_CATALOG: Readonly<
  Record<ScenarioCategory, Partial<Record<ScenarioPoolTier, readonly string[]>>>
> = {
  movement: {
    primary: ['fuglaaXYShortstrafes'],
    // Future Kovaaks / Aim Lab imports (placeholders for pool architecture):
    secondary: [],
    advanced: [],
    warmup: [],
    maintain: ['fuglaaXYShortstrafes'],
    competition: [],
  },
  tracking: {
    primary: ['Smooth Tracking', 'Smooth Vertical Tracking'],
    secondary: ['Ground Tracking', 'Air Tracking 180'],
    advanced: ['Thin Aiming Long', 'Thin Aiming Short', 'Air Dodge'],
    warmup: ['Ground Tracking'],
    maintain: ['Smooth Tracking'],
    competition: ['iiTzTimmy - Ascended Tracking 90'],
  },
  clicking: {
    primary: ['Tile Frenzy Mini', 'Clicking Bounce'],
    secondary: ['Reflex Flick - Fair', 'Clicking Static 5'],
    advanced: ['iiTzTimmy - Tile Frenzy', 'Clicking 3 Wide'],
    warmup: ['Tile Frenzy Mini', 'CB ThreeClick Easy'],
    maintain: ['Tile Frenzy Mini'],
    competition: ['Pokeball Frenzy Auto Small'],
  },
  switching: {
    primary: ['Target Switching 360 Thin', 'iiTzTimmy - Smoothbot Switch Robots'],
    secondary: ['Switching Humanoid', 'Switching Spheres'],
    advanced: [],
    warmup: ['Target Switching 360 Thin'],
    maintain: ['iiTzTimmy - Smoothbot Switch Robots'],
    competition: [],
  },
  mixed: {
    primary: ['Movement Clicking Bounce', 'Clicking Bounce'],
    secondary: ['Movement Tracking'],
    advanced: ['iiTzTimmy - Tile Frenzy 180 Strafing 400Prct Track'],
    warmup: ['Movement Clicking Bounce'],
    maintain: ['Movement Clicking Bounce'],
    competition: [],
  },
  unknown: {
    primary: ['KovaaKs Sandbox Intro Scenario', 'Tile Frenzy Mini'],
    secondary: [],
    advanced: [],
    warmup: ['KovaaKs Sandbox Intro Scenario'],
    maintain: ['Tile Frenzy Mini'],
    competition: [],
  },
}

/** Tier order used when resolving eligible pool members per intent. */
export const INTENT_POOL_TIERS: Readonly<
  Record<TrainingIntent, readonly ScenarioPoolTier[]>
> = {
  IMPROVE: ['primary', 'secondary', 'advanced'],
  MAINTAIN: ['maintain', 'primary'],
  WARMUP: ['warmup', 'primary'],
  INTENSIVE: ['primary', 'secondary', 'advanced', 'competition'],
}

export const TIER_PRIORITY: Readonly<Record<ScenarioPoolTier, number>> = {
  warmup: 0,
  maintain: 1,
  primary: 2,
  secondary: 3,
  advanced: 4,
  competition: 5,
}
