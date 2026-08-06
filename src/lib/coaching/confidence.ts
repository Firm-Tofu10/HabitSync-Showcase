import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'

import type { HabitCoachingSignals } from './types'

export function computeCoachingConfidence(
  signals: HabitCoachingSignals,
  prescription: CoachingPrescriptionPlan
): number {
  const contractConfidence =
    signals.consistency.confidence * 0.2 +
    signals.health.confidence * 0.15 +
    signals.performance.confidence * 0.2 +
    signals.skill.confidence * 0.1 +
    signals.trainingIntent.confidence * 0.1 +
    signals.readiness.confidence * 0.25

  let confidence = Math.round(contractConfidence)

  if (prescription.prescribedRecommendations.length === 0) {
    confidence = Math.round(confidence * 0.7)
  }

  if (signals.performance.overview.length === 0) {
    confidence = Math.round(confidence * 0.75)
  }

  return Math.max(0, Math.min(100, confidence))
}
