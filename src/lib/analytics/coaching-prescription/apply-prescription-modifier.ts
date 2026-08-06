import type { PrescriptionModifier } from '@/lib/analytics/recommendation-translation/types'

import { fatigueRank } from './sequence-prescriptions'
import type { CoachingPrescription } from './types'

export function applyPrescriptionModifier(
  prescription: CoachingPrescription,
  modifier: PrescriptionModifier
): CoachingPrescription {
  let suggestedRunsMin = prescription.suggestedRunsMin
  let suggestedRunsMax = prescription.suggestedRunsMax
  let fatigueCost = prescription.fatigueCost

  if (modifier.runsMinDelta !== undefined) {
    suggestedRunsMin = Math.max(1, suggestedRunsMin + modifier.runsMinDelta)
  }

  if (modifier.runsMaxDelta !== undefined) {
    suggestedRunsMax = Math.max(
      suggestedRunsMin,
      suggestedRunsMax + modifier.runsMaxDelta
    )
  }

  if (
    modifier.maxFatigueCost &&
    fatigueRank(fatigueCost) > fatigueRank(modifier.maxFatigueCost)
  ) {
    fatigueCost = modifier.maxFatigueCost
  }

  return {
    ...prescription,
    suggestedRunsMin,
    suggestedRunsMax,
    fatigueCost,
  }
}
