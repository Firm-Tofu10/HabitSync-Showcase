import type { ReadinessMetricComponent } from './types'
import type { HabitReadinessSignals, ReadinessEvidence } from './types'

export function buildReadinessEvidence(input: {
  signals: HabitReadinessSignals
  referenceDate: string
  readinessScore: number
  readinessState: string
  avgWarmupPct: number | null
  avgFatigueRate: number | null
  nearPeakCount: number
  belowBaselineCount: number
  recoveryPhase: string
}): ReadinessEvidence {
  const { signals } = input
  // Readiness scoring intentionally stays streak-independent (this evidence
  // is explainability only — see `readiness/score.ts`, unmodified). The
  // canonical Streak is included purely as additional context distinguishing
  // "active but not yet fulfilled" from "commitment already fulfilled."
  const consistencyStreak = signals.consistency.consistencyStreak

  const components: ReadinessMetricComponent[] = [
    {
      id: 'attendance_30d',
      labelKey: 'readiness.evidence.attendance_30d',
      rawValue: Math.round(signals.consistency.attendanceRate30d * 100),
      explanation: `30-day attendance rate ${Math.round(signals.consistency.attendanceRate30d * 100)}% (streak-independent).`,
    },
    {
      id: 'long_term_consistency',
      labelKey: 'readiness.evidence.long_term_consistency',
      rawValue: signals.consistency.longTermConsistencyScore,
      explanation: `Long-term consistency score ${signals.consistency.longTermConsistencyScore}.`,
    },
    {
      id: 'health_state',
      labelKey: 'readiness.evidence.health_state',
      rawValue: signals.health.healthState,
      explanation: `Health state ${signals.health.healthState} with stability ${signals.health.stability}.`,
    },
    {
      id: 'dominant_form',
      labelKey: 'readiness.evidence.dominant_form',
      rawValue: signals.performance.dominantFormStatus,
      explanation: `Dominant form status ${signals.performance.dominantFormStatus ?? 'unknown'}.`,
    },
    {
      id: 'training_intent',
      labelKey: 'readiness.evidence.training_intent',
      rawValue: signals.trainingIntent.intent,
      explanation: `Training intent ${signals.trainingIntent.intent} adjusts preparedness thresholds.`,
    },
    {
      id: 'readiness_score',
      labelKey: 'readiness.evidence.readiness_score',
      rawValue: input.readinessScore,
      explanation: `Composed readiness score ${input.readinessScore} → ${input.readinessState}.`,
    },
  ]

  if (consistencyStreak) {
    components.push({
      id: 'expectation_window',
      labelKey: 'readiness.evidence.expectation_window',
      rawValue: consistencyStreak.currentWindowSatisfied ? 'satisfied' : 'unsatisfied',
      explanation: `${consistencyStreak.frequency} expectation window ${
        consistencyStreak.currentWindowSatisfied ? 'satisfied' : 'not yet satisfied'
      } (${consistencyStreak.currentWindowProgressCount}/${consistencyStreak.targetCount}) — readiness scoring does not use this signal, shown for explainability only.`,
    })
  }

  return {
    evaluatedAt: input.referenceDate,
    components,
    inputsSummary: {
      intent: signals.trainingIntent.intent,
      dominantFormStatus: signals.performance.dominantFormStatus,
      attendanceRate30d: signals.consistency.attendanceRate30d,
      healthState: signals.health.healthState,
      sessionContextSampleCount:
        signals.sessionContext?.reduce(
          (sum, item) => sum + item.sessionSampleCount,
          0
        ) ?? 0,
      nearPeakCount: input.nearPeakCount,
      belowBaselineCount: input.belowBaselineCount,
      avgWarmupPct: input.avgWarmupPct,
      avgFatigueRate: input.avgFatigueRate,
      recoveryPhase: input.recoveryPhase,
      currentStreak: signals.consistency.currentStreak,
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
