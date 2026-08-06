import { computeCoachingConfidence } from './confidence'
import { buildCoachingEvidence } from './evidence'
import {
  COACHING_ENGINE_VERSION,
  type CoachingEvaluationContext,
  type CoachingResult,
  type HabitCoachingSignals,
} from './types'

export function assembleCoachingResult(input: {
  context: CoachingEvaluationContext
  signals: HabitCoachingSignals
  pipeline: Pick<
    CoachingResult,
    | 'prescription'
    | 'prioritizedFindings'
    | 'dailySummary'
    | 'explainability'
    | 'effectiveness'
    | 'insights'
    | 'narratives'
    | 'evaluationDashboard'
  >
}): CoachingResult {
  const confidence = computeCoachingConfidence(
    input.signals,
    input.pipeline.prescription
  )

  const evidence = buildCoachingEvidence({
    signals: input.signals,
    referenceDate: input.context.referenceDate,
    archetypeId: input.context.archetypeId,
    prescription: input.pipeline.prescription,
    findingCount: input.pipeline.prioritizedFindings.length,
  })

  return {
    habitId: input.context.habitId,
    archetypeId: input.context.archetypeId,
    referenceDate: input.context.referenceDate,
    prescription: input.pipeline.prescription,
    prioritizedFindings: input.pipeline.prioritizedFindings,
    dailySummary: input.pipeline.dailySummary,
    explainability: input.pipeline.explainability,
    effectiveness: input.pipeline.effectiveness,
    insights: input.pipeline.insights,
    narratives: input.pipeline.narratives,
    evaluationDashboard: input.pipeline.evaluationDashboard,
    confidence,
    evidence,
    engineVersion: COACHING_ENGINE_VERSION,
  }
}

/**
 * Deterministic Coaching Engine — composes Tier 1 + Tier 2 contracts into prescriptions.
 * Spec: docs/architecture/system-specifications/coaching.md
 *
 * Archetype-specific pipelines are invoked via adapters; this core validates contract presence only.
 */
export function evaluateCoaching(
  context: CoachingEvaluationContext,
  signals: HabitCoachingSignals,
  pipeline: Pick<
    CoachingResult,
    | 'prescription'
    | 'prioritizedFindings'
    | 'dailySummary'
    | 'explainability'
    | 'effectiveness'
    | 'insights'
    | 'narratives'
    | 'evaluationDashboard'
  >
): CoachingResult {
  return assembleCoachingResult({ context, signals, pipeline })
}
