import { formatScenarioCategoryLabel } from '@/lib/analytics/classification/format'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'

import type { CoachingReason } from './types'

export function buildCategoryReasons(
  recommendation: PracticeRecommendation
): CoachingReason[] {
  const label = formatScenarioCategoryLabel(recommendation.category)
  const reasons: CoachingReason[] = [
    {
      type: 'category',
      text: `${label} is a current coaching priority (priority ${recommendation.priority}).`,
      evidence: recommendation.reasons.slice(0, 3),
    },
  ]

  if (recommendation.reason) {
    reasons.push({
      type: 'category',
      text: recommendation.reason,
      evidence: recommendation.supportingEvidence.map(
        (item) => `${item.label}: ${item.value}`
      ),
    })
  }

  return reasons
}

export function buildFatigueReason(
  fatigueLabel: string,
  rationale?: string
): CoachingReason {
  return {
    type: 'fatigue',
    text: `Fatigue tier: ${fatigueLabel}.`,
    evidence: rationale ? [rationale] : undefined,
  }
}

export function buildPrescriptionReason(rationale: string): CoachingReason {
  return {
    type: 'prescription',
    text: rationale,
  }
}
