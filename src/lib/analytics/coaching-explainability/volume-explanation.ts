import { formatSuggestedVolume } from '@/lib/analytics/coaching-prescription/build-prescriptions'
import type { CoachingPrescription } from '@/lib/analytics/coaching-prescription/types'
import type { PrescriptionModifier } from '@/lib/analytics/recommendation-translation/types'

import type { CoachingReason } from './types'

export function buildVolumeReasons(
  prescription: CoachingPrescription | null,
  modifier: PrescriptionModifier
): CoachingReason[] {
  if (!prescription) {
    return []
  }

  const reasons: CoachingReason[] = [
    {
      type: 'volume',
      text: `Suggested volume: ${formatSuggestedVolume(prescription)}.`,
      evidence: [prescription.rationale],
    },
  ]

  if (modifier.runsMaxDelta !== undefined && modifier.runsMaxDelta < 0) {
    reasons.push({
      type: 'volume',
      text: 'Volume reduced to preserve consistency and limit fatigue.',
      evidence: [`Run cap adjusted by ${modifier.runsMaxDelta} (max).`],
    })
  }

  if (modifier.runsMaxDelta !== undefined && modifier.runsMaxDelta > 0) {
    reasons.push({
      type: 'volume',
      text: 'Volume expanded for adaptation-focused training.',
      evidence: [`Run cap adjusted by +${modifier.runsMaxDelta} (max).`],
    })
  }

  if (modifier.runsMinDelta !== undefined && modifier.runsMinDelta < 0) {
    reasons.push({
      type: 'volume',
      text: 'Minimum runs lowered for a shorter activation block.',
    })
  }

  return reasons
}
