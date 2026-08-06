import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { CoachingPrescriptionPlan } from '@/lib/analytics/coaching-prescription/types'

import type { CoachingEvidence, CoachingMetricComponent, HabitCoachingSignals } from './types'

export function buildCoachingEvidence(input: {
  signals: HabitCoachingSignals
  referenceDate: string
  archetypeId: ActivityArchetypeId
  prescription: CoachingPrescriptionPlan
  findingCount: number
}): CoachingEvidence {
  const { signals } = input
  // Initiative 2F — Water now consumes the same expectation-window evidence as
  // other archetypes when `consistencyStreak` is present (no new heuristics).
  const consistencyStreak = signals.consistency.consistencyStreak

  const components: CoachingMetricComponent[] = [
    {
      id: 'training_intent',
      labelKey: 'coaching.evidence.training_intent',
      rawValue: signals.trainingIntent.intent,
      explanation: `Prescription translated for ${signals.trainingIntent.intent} intent.`,
    },
    {
      id: 'readiness_state',
      labelKey: 'coaching.evidence.readiness_state',
      rawValue: signals.readiness.readinessState,
      explanation: `Readiness state ${signals.readiness.readinessState} gates prescription volume.`,
    },
    {
      id: 'weakness_count',
      labelKey: 'coaching.evidence.weakness_count',
      rawValue: input.findingCount,
      explanation: `${input.findingCount} prioritized weakness finding(s).`,
    },
    {
      id: 'prescription_count',
      labelKey: 'coaching.evidence.prescription_count',
      rawValue: input.prescription.prescribedRecommendations.length,
      explanation: `${input.prescription.prescribedRecommendations.length} prescribed recommendation block(s).`,
    },
  ]

  if (consistencyStreak) {
    components.push({
      id: 'expectation_window',
      labelKey: 'coaching.evidence.expectation_window',
      rawValue: consistencyStreak.currentWindowSatisfied ? 'satisfied' : 'unsatisfied',
      explanation: `${consistencyStreak.frequency} expectation window ${
        consistencyStreak.currentWindowSatisfied ? 'satisfied' : 'not yet satisfied'
      } (${consistencyStreak.currentWindowProgressCount}/${consistencyStreak.targetCount}); ${consistencyStreak.currentStreak}-window canonical streak, ${consistencyStreak.vacationWindowsExcluded} vacation window(s) excluded.`,
    })
  }

  return {
    evaluatedAt: input.referenceDate,
    components,
    inputsSummary: {
      intent: signals.trainingIntent.intent,
      readinessState: signals.readiness.readinessState,
      readinessScore: signals.readiness.readinessScore,
      dominantFormStatus: signals.performance.dominantFormStatus,
      healthState: signals.health.healthState,
      attendanceRate30d: signals.consistency.attendanceRate30d,
      findingCount: input.findingCount,
      prescriptionCount: input.prescription.prescribedRecommendations.length,
      ...(consistencyStreak
        ? {
            consistencyStreakCurrent: consistencyStreak.currentStreak,
            consistencyStreakTarget: consistencyStreak.targetCount,
            currentWindowSatisfied: consistencyStreak.currentWindowSatisfied ? 'satisfied' : 'unsatisfied',
            vacationWindowsExcluded: consistencyStreak.vacationWindowsExcluded,
          }
        : {}),
    },
  }
}
