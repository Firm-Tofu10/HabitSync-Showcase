export type {
  CompletionEvent,
  CompletionEventType,
  FrequencySpec,
  HabitBehavioralSignals,
  HabitHealthResult,
  HealthEvaluationContext,
  HealthEvidence,
  HealthRiskIndicator,
  HealthScoreComponent,
  HealthState,
  HealthTrend,
  RecoveryPhase,
  ConfidenceLevel,
} from './types'

export {
  HEALTH_COMPONENT_WEIGHTS,
  HEALTH_DAILY_DELTA_CAP,
  HEALTH_ENGINE_VERSION,
  NEW_HABIT_GRACE_DAYS,
} from './types'

export { buildBehavioralSignals, componentRawScores } from './signals'
export type { BuildBehavioralSignalsInput } from './signals'

export { evaluateHabitHealth } from './evaluate'

export {
  localHabitHealthScoreStore,
  createInMemoryHabitHealthScoreStore,
  evaluateWithHealthScorePersistence,
} from './health-score-store'
export type { HabitHealthScoreRecord, HabitHealthScoreStore } from './health-score-store'

export {
  evaluateExpectationHealth,
  applyExpectationBaselineToScore,
  applyCompletionGroupHealthProtection,
  computeDaysIntoCalendarWeek,
  computeDaysRemainingInWeek,
} from './expectation-health'
export type {
  ExpectationHealthInput,
  ExpectationHealthEvaluation,
  ExpectationHealthState,
  CompletionGroupProtection,
} from './expectation-health'

export { buildExpectationHealthInput } from './build-expectation-health-input'

export { evaluateAimTrainingHealth, AIM_TRAINING_DAYS_PER_WEEK } from './adapters/aim'
export type { AimHealthAdapterInput } from './adapters/aim'

export { evaluateLearningHealth, LEARNING_DAYS_PER_WEEK } from './adapters/learning'
export type { LearningHealthAdapterInput } from './adapters/learning'

export {
  evaluateWaterIntakeHealth,
  WATER_DAYS_PER_WEEK,
} from './adapters/water'
export type { WaterHealthAdapterInput } from './adapters/water'

export {
  toArchetypeHealthScore,
  clampHealthScore,
  computeOverallHealthScore,
} from './legacy-score'

export type {
  ArchetypeHealthScore,
  ArchetypeHealthScoreWithMeta,
  HealthDimension,
} from './legacy-score'
