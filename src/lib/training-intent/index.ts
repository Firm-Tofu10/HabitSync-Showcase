export type {
  FatigueTolerance,
  HabitTrainingIntentSignals,
  IntentPlanningParameters,
  PerformanceVarianceBand,
  ReadinessConfidence,
  ReadinessProfile,
  ReadinessState,
  ScenarioPreference,
  TrainingIntent,
  TrainingIntentDefinition,
  TrainingIntentEvaluationContext,
  TrainingIntentEvidence,
  TrainingIntentMetricComponent,
  TrainingIntentProfile,
  TrainingIntentResult,
} from './types'

export {
  TRAINING_INTENT_DEFINITIONS,
  TRAINING_INTENT_ENGINE_VERSION,
} from './types'

export { evaluateTrainingIntent } from './evaluate'
export { buildTrainingIntentEvidence } from './evidence'
export { resolveIntentPlanningParameters } from './planning-parameters'

export {
  evaluateAimTrainingIntent,
  type AimTrainingIntentAdapterInput,
} from './adapters/aim'
export {
  evaluateLearningTrainingIntent,
  type LearningTrainingIntentAdapterInput,
} from './adapters/learning'
export {
  evaluateWaterIntakeTrainingIntent,
  type WaterTrainingIntentAdapterInput,
} from './adapters/water'

export {
  getIntentTranslationStrategy,
  translateRecommendationsForIntent,
  preferScenariosByFatigue,
  rankScenarioByFatigue,
} from './translation'
export type {
  IntentTranslationStrategy,
  PrescriptionModifier,
  RecommendationTranslationInput,
  RecommendationTranslationPlan,
  SequencingPreference,
  TranslatedRecommendation,
} from './translation'

export type { TrainingIntentSelection, TrainingIntentStore } from './training-intent-store'
export {
  createInMemoryTrainingIntentStore,
  localTrainingIntentStore,
} from './training-intent-store'

export { getTrainingIntentProfile } from './intent-profiles'

export type {
  CategoryWarmupStats,
  WarmupProfileV2,
  WarmupProfileV2Input,
} from './warmup-profile-v2'
export {
  buildWarmupProfileV2,
  getCategoryWarmupStats,
} from './warmup-profile-v2'

export type { ReadinessModelingInput } from './readiness-modeling'
export {
  buildReadinessProfile,
  formatReadinessState,
  getPrimaryCategoriesForReadiness,
} from './readiness-modeling'

export type {
  CategoryWarmupRecommendation,
  CategoryWarmupStatus,
  AdaptiveWarmupPlan,
  AdaptiveWarmupInput,
} from './adaptive-warmup'
export { buildAdaptiveWarmupPlan } from './adaptive-warmup'

export type {
  IntentPlan,
  IntentPlanAction,
  IntentPlanVolume,
  IntentPlanningInput,
} from './intent-planning'
export { buildIntentPlan } from './intent-planning'

export type {
  IntentCoachingAugmentationInput,
  IntentCoachingGuidance,
} from './coaching-intent-augmentation'
export {
  buildIntentCoachingGuidance,
  enrichNarrativesWithIntent,
} from './coaching-intent-augmentation'

export type { ArchetypeIntentMapping, IntentReadinessBridge } from './future-extensions'
export {
  createIntentReadinessBridge,
  FUTURE_ARCHETYPE_INTENT_MAPPINGS,
} from './future-extensions'

export type {
  CalibratedReadinessProfile,
  ReadinessCalibrationSummary,
  ReadinessOutcome,
  WarmupEffectivenessProfile,
  PersonalReadinessCalibration,
} from './calibration'

export {
  buildCalibratedReadinessProfile,
  buildReadinessCalibrationSummary,
  buildReadinessOutcomes,
  buildWarmupEffectivenessProfile,
  buildPersonalReadinessCalibration,
  computeReadinessAccuracy,
} from './calibration'

export type {
  IntentWarmupAdaptation,
  PersonalWarmupOptimizationInput,
  PersonalWarmupSummary,
  PersonalWarmupSequence,
  ReadyToPlayAssessment,
  ReadyToPlayState,
  ScenarioWarmupEffectiveness,
  WarmupDiminishingReturnsProfile,
  WarmupSequenceStep,
} from './warmup-optimization'

export {
  adaptWarmupOptimizationForIntent,
  buildPersonalWarmupOptimization,
  buildPersonalWarmupSummary,
  buildPersonalWarmupSequence,
  buildReadyToPlayAssessment,
  buildScenarioWarmupEffectiveness,
  buildWarmupDiminishingReturnsProfile,
  enrichGuidanceWithWarmupOptimization,
  enrichNarrativesWithWarmupOptimization,
  formatWarmupSequenceLine,
} from './warmup-optimization'
