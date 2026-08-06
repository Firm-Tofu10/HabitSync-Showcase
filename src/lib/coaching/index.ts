export type {
  CoachingEffectivenessSummary,
  CoachingEvaluationContext,
  CoachingEvidence,
  CoachingMetricComponent,
  CoachingResult,
  HabitCoachingSignals,
} from './types'

export { COACHING_ENGINE_VERSION } from './types'

export { evaluateCoaching } from './evaluate'
export { applyReadinessGates } from './readiness-gates'
export { computeCoachingConfidence } from './confidence'
export { buildCoachingEvidence } from './evidence'
export { runAimCoachingPipeline } from './pipeline/aim-pipeline'

export {
  evaluateAimTrainingCoaching,
  type AimCoachingAdapterInput,
} from './adapters/aim'
export {
  evaluateLearningCoaching,
  type LearningCoachingAdapterInput,
} from './adapters/learning'
export {
  evaluateWaterIntakeCoaching,
  type WaterCoachingAdapterInput,
} from './adapters/water'

/** @deprecated Use `evaluateCoachingEffectiveness` from `@/lib/analytics/evaluation-framework`. */
export { evaluateCoaching as evaluateCoachingEffectiveness } from '@/lib/analytics/evaluation-framework'
