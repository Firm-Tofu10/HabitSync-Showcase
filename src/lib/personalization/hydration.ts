import {
  buildHydrationTargetProfile,
  type HydrationProfileInput,
  type HydrationTargetProfile,
} from '@/lib/water-intake/hydration-target'

import { buildPersonalizationInputs } from './inputs'
import type { PersonalizationInputs } from './types'
import type { UserProfile } from '@/lib/user-profile'

/**
 * Maps personalization inputs into the existing hydration target calculator.
 * Does not alter hydration-target.ts formulas — translation only.
 */
export function mapPersonalizationToHydrationInput(
  inputs: PersonalizationInputs
): HydrationProfileInput {
  return {
    weightLbs: inputs.weightLbs ?? undefined,
    activityLevel: inputs.activityLevel ?? undefined,
  }
}

export function buildPersonalizedHydrationTarget(
  profile: UserProfile
): HydrationTargetProfile {
  const inputs = buildPersonalizationInputs(profile)
  return buildHydrationTargetProfile(mapPersonalizationToHydrationInput(inputs))
}

export function buildPersonalizedHydrationTargetFromInputs(
  inputs: PersonalizationInputs
): HydrationTargetProfile {
  return buildHydrationTargetProfile(mapPersonalizationToHydrationInput(inputs))
}
