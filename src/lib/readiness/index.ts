export type {
  HabitReadinessSignals,
  ReadinessEvaluationContext,
  ReadinessEvidence,
  ReadinessMetricComponent,
  ReadinessResult,
  ReadinessState,
  SessionContextSignal,
} from './types'

export { READINESS_ENGINE_VERSION } from './types'

export { evaluateReadiness } from './evaluate'
export { formatReadinessState } from './format'
export { computeReadinessScore } from './score'
export { resolveReadinessState } from './state'

export {
  evaluateAimTrainingReadiness,
  type AimReadinessAdapterInput,
} from './adapters/aim'
export {
  evaluateLearningReadiness,
  type LearningReadinessAdapterInput,
} from './adapters/learning'
export {
  evaluateWaterIntakeReadiness,
  type WaterReadinessAdapterInput,
} from './adapters/water'
