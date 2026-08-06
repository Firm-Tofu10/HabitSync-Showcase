export type {
  AttributionConfidence,
  EnergyLevel,
  FocusLevel,
  PerformanceDirection,
  SleepQuality,
} from './types'

export type { DailyContextEntry, DailyContextInput } from './daily-context'
export {
  createDailyContextEntry,
  countFilledContextFields,
  isDailyContextComplete,
} from './daily-context'

export type { DailyContextStore } from './daily-context-store'
export {
  createInMemoryDailyContextStore,
  localDailyContextStore,
} from './daily-context-store'

export type { ConsistencyProfile } from './consistency-analytics'
export { buildConsistencyProfile } from './consistency-analytics'

export type { RecoveryProfile, RecoveryStatus } from './recovery-modeling'
export { buildRecoveryProfile } from './recovery-modeling'

export type {
  FatigueTendency,
  HumanPerformanceProfile,
  VolatilityLevel,
  WarmupTendency,
} from './human-performance-profile'
export {
  buildHumanPerformanceProfile,
  formatRecoveryStatus,
} from './human-performance-profile'

export type {
  AttributionFactor,
  PerformanceAttribution,
} from './performance-attribution'
export {
  generateGlobalInfluences,
  generatePerformanceAttributions,
} from './performance-attribution'

export type {
  AugmentedCoachNarrative,
  CoachingAttributionSupplement,
} from './coaching-augmentation'
export {
  buildCoachingAttributionSupplements,
  enrichCoachNarratives,
  formatAttributionAppendix,
} from './coaching-augmentation'

export type {
  ContextExtractionResult,
  ContextExtractor,
  VoiceContextPipeline,
  VoiceNote,
} from './voice-context'
export { createVoiceContextPipeline } from './voice-context'

export type {
  CrossArchetypeDependencyAnalyzer,
  NutritionArchitectureBridge,
  SleepArchitectureBridge,
  VoiceCoachingBridge,
} from './future-extensions'
