import { buildReadinessEvidence } from './evidence'
import { computeReadinessConfidence } from './confidence'
import { resolveRecoveryPhase } from './recovery'
import { buildScoreInputs, computeReadinessScore } from './score'
import { resolveReadinessState } from './state'
import {
  READINESS_ENGINE_VERSION,
  type HabitReadinessSignals,
  type ReadinessEvaluationContext,
  type ReadinessResult,
} from './types'

/**
 * Deterministic Readiness Engine — composes Tier 1 contracts + Training Intent.
 * Spec: docs/architecture/system-specifications/readiness.md
 */
export function evaluateReadiness(
  context: ReadinessEvaluationContext,
  signals: HabitReadinessSignals
): ReadinessResult {
  const scoreInputs = buildScoreInputs(signals)
  const recoveryPhase = resolveRecoveryPhase(signals.health)

  const readinessScore = computeReadinessScore({
    trainingIntent: signals.trainingIntent,
    consistency: signals.consistency,
    health: signals.health,
    performance: signals.performance,
    skill: signals.skill,
    avgWarmupPct: scoreInputs.avgWarmupPct,
    avgFatigueRate: scoreInputs.avgFatigueRate,
  })

  const readinessState = resolveReadinessState({
    score: readinessScore,
    avgFatigueRate: scoreInputs.avgFatigueRate,
    avgWarmupPct: scoreInputs.avgWarmupPct,
    nearPeakCount: scoreInputs.nearPeakCount,
    recoveryPhase,
    trainingIntent: signals.trainingIntent,
  })

  const spread = Math.abs(
    (scoreInputs.avgWarmupPct ?? 30) - (scoreInputs.avgFatigueRate ?? 30)
  )
  const confidence = computeReadinessConfidence(signals, spread)

  const evidence = buildReadinessEvidence({
    signals,
    referenceDate: context.referenceDate,
    readinessScore,
    readinessState,
    avgWarmupPct: scoreInputs.avgWarmupPct,
    avgFatigueRate: scoreInputs.avgFatigueRate,
    nearPeakCount: scoreInputs.nearPeakCount,
    belowBaselineCount: scoreInputs.belowBaselineCount,
    recoveryPhase,
  })

  return {
    habitId: context.habitId,
    archetypeId: context.archetypeId,
    referenceDate: context.referenceDate,
    readinessScore,
    readinessState,
    confidence,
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
    },
    evidence,
    engineVersion: READINESS_ENGINE_VERSION,
  }
}
