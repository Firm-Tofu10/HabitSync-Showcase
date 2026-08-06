export type {
  ActivityArchetype,
  ActivityArchetypeId,
  ArchetypeCategoryDefinition,
  ArchetypeConfiguration,
  ArchetypeConfigurationOverrides,
  ArchetypeCoachingSettings,
  ArchetypeContextQuestion,
  ArchetypeExtensionPoints,
  ArchetypeMetricDefinition,
  CrossArchetypeDependencyExtension,
  HumanPerformanceModelingExtension,
  NutritionArchitectureExtension,
  VoiceContextCaptureExtension,
} from './types'

export {
  buildArchetypeConfiguration,
  parseArchetypeConfiguration,
  resolveHabitArchetypeConfiguration,
  type HabitArchetypeSource,
} from './configuration'

export {
  ARCHETYPE_DISPLAY_ORDER,
  DEFAULT_ACTIVITY_ARCHETYPE_ID,
  getActivityArchetype,
  getActivityArchetypeOrDefault,
  getArchetypeCoachingSettings,
  getArchetypeSuggestedCategories,
  getArchetypeSuggestedContextQuestions,
  getArchetypeSuggestedMetrics,
  isActivityArchetypeId,
  listActivityArchetypes,
  listCreatableArchetypes,
} from './registry'

export {
  AIM_TRAINING_SEED_METRIC_NAMES,
  buildHabitInsertPayload,
  buildMetricSeedRows,
  configurationMatchesAimTrainingSeed,
  getAimTrainingDefaultMetricNames,
  metricToInsertRow,
  type CreateHabitPayload,
} from './habit-creation'

export { aimTrainingArchetype } from './definitions/aim-training'

export type {
  ArchetypeHealthScore,
  ArchetypeHealthScoreWithMeta,
  HealthDimension,
  HabitHealthResult,
} from '@/lib/health'
export {
  clampHealthScore,
  computeOverallHealthScore,
  evaluateAimTrainingHealth,
  evaluateLearningHealth,
  evaluateWaterIntakeHealth,
  toArchetypeHealthScore,
} from '@/lib/health'

export type { SharedCoachingSummary } from './shared-coaching'
export {
  mapAimCoachingToShared,
  mapLearningCoachingToShared,
  mapWaterCoachingToShared,
  toSharedCoachingSummary,
} from './shared-coaching'

export type { HabitPlatformSummary } from './platform-analytics'
export {
  buildAllHabitPlatformSummaries,
  buildAimHabitPlatformSummaryFromData,
  buildLearningHabitPlatformSummaryFromData,
  buildWaterHabitPlatformSummaryFromData,
  buildHabitPlatformSummary,
  healthScoreColor,
} from './platform-analytics'
export type {
  AimPlatformSummaryFromDataInput,
  LearningPlatformSummaryFromDataInput,
  WaterPlatformSummaryFromDataInput,
} from './platform-analytics'

export {
  buildSleepHabitPlatformSummaryFromData,
  buildSleepPlatformSummary,
} from '@/lib/sleep/sleep-platform-summary'
export type { SleepPlatformSummaryFromDataInput } from '@/lib/sleep/sleep-platform-summary'

export type {
  FutureArchetypeHealthIntegration,
  FutureArchetypeHealthMapping,
  FuturePlatformIntegrations,
} from './future-health-mappings'
export { FUTURE_ARCHETYPE_HEALTH_MAPPINGS } from './future-health-mappings'
