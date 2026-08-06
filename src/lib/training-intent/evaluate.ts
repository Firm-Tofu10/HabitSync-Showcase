import { buildTrainingIntentEvidence } from './evidence'
import { resolveIntentPlanningParameters } from './planning-parameters'
import {
  TRAINING_INTENT_ENGINE_VERSION,
  type HabitTrainingIntentSignals,
  type TrainingIntentEvaluationContext,
  type TrainingIntentResult,
} from './types'

function resolveConfidence(userDeclared: boolean): number {
  return userDeclared ? 100 : 70
}

/**
 * Deterministic Training Intent Engine — normalizes user-declared session goals.
 * Spec: docs/architecture/system-specifications/training-intent.md
 */
export function evaluateTrainingIntent(
  context: TrainingIntentEvaluationContext,
  signals: HabitTrainingIntentSignals
): TrainingIntentResult {
  const userDeclared = signals.userDeclared ?? false
  const profile = resolveIntentPlanningParameters(signals.selectedIntent)

  const evidence = buildTrainingIntentEvidence({
    intent: signals.selectedIntent,
    profile,
    referenceDate: context.referenceDate,
    archetypeId: context.archetypeId,
    userDeclared,
  })

  return {
    habitId: context.habitId,
    archetypeId: context.archetypeId,
    referenceDate: context.referenceDate,
    intent: signals.selectedIntent,
    profile,
    confidence: resolveConfidence(userDeclared),
    evidence,
    engineVersion: TRAINING_INTENT_ENGINE_VERSION,
  }
}
