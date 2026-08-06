import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'
import { sequencePrescriptions } from '@/lib/analytics/coaching-prescription'
import type { ReadinessResult } from '@/lib/readiness'

function maxRunsForState(state: ReadinessResult['readinessState']): number {
  switch (state) {
    case 'PEAK':
    case 'READY':
      return 6
    case 'WARMING_UP':
      return 3
    case 'FATIGUED':
      return 2
    case 'COLD':
      return 1
    default:
      return 4
  }
}

function maxRecommendationsForState(
  state: ReadinessResult['readinessState']
): number {
  if (state === 'COLD') return 1
  if (state === 'FATIGUED') return 2
  return Number.POSITIVE_INFINITY
}

/**
 * Caps prescription intensity using upstream ReadinessResult — no readiness recomputation.
 */
export function applyReadinessGates(
  plan: CoachingPrescriptionPlan,
  readiness: ReadinessResult
): CoachingPrescriptionPlan {
  const maxRuns = maxRunsForState(readiness.readinessState)
  const maxRecommendations = maxRecommendationsForState(readiness.readinessState)

  const prescribedRecommendations = plan.prescribedRecommendations
    .slice(0, Number.isFinite(maxRecommendations) ? maxRecommendations : undefined)
    .map((entry) => ({
      ...entry,
      prescriptions: entry.prescriptions.map((prescription) => {
        let suggestedRunsMin = Math.min(prescription.suggestedRunsMin, maxRuns)
        let suggestedRunsMax = Math.min(prescription.suggestedRunsMax, maxRuns)

        if (
          readiness.readinessState === 'FATIGUED' &&
          prescription.fatigueCost === 'HIGH'
        ) {
          suggestedRunsMin = Math.min(suggestedRunsMin, 1)
          suggestedRunsMax = Math.min(suggestedRunsMax, 2)
        }

        if (suggestedRunsMin > suggestedRunsMax) {
          suggestedRunsMin = suggestedRunsMax
        }

        return {
          ...prescription,
          suggestedRunsMin,
          suggestedRunsMax,
        }
      }),
    }))

  const primaryPrescriptions = prescribedRecommendations.flatMap((entry) =>
    entry.prescriptions.length > 0 ? [entry.prescriptions[0]] : []
  )

  return {
    ...plan,
    prescribedRecommendations,
    sessionSequence: sequencePrescriptions(primaryPrescriptions, {
      preference:
        readiness.readinessState === 'FATIGUED'
          ? 'prefer_low_fatigue_first'
          : undefined,
    }),
  }
}
