import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { FatigueCost } from '@/lib/analytics/coaching-prescription/types'

/**
 * Confidence in a metadata value — expected to evolve as evidence accumulates.
 * @see docs/scenario-intelligence.md
 */
export type KnowledgeConfidenceLevel =
  | 'very_low'
  | 'low'
  | 'medium'
  | 'high'
  | 'very_high'

/** Where knowledge about a scenario originated. */
export type MetadataSource =
  | 'community_research'
  | 'personal_observation'
  | 'measured_correlation'
  | 'platform_catalog'
  | 'classification_fallback'
  | 'scientific_literature'
  | 'coach_curriculum'
  | 'user_import'
  | 'unknown'

export type ScenarioPlatform = 'kovaaks' | 'aim_lab' | 'aim_beast' | 'custom' | 'unknown'

export type ScenarioLifecycleStatus = 'active' | 'deprecated' | 'unknown'

export type TrainingIntentSuitability = 'warmup' | 'maintain' | 'improve' | 'intensive'

export type LevelScale = 'low' | 'medium' | 'high'

export type StaticDynamicScale = 'static' | 'dynamic' | 'mixed'

export type TargetSizeScale = 'small' | 'medium' | 'large'

export type TargetSpeedScale = 'slow' | 'medium' | 'fast'

/** A single attributed value with explicit confidence and provenance. */
export type ConfidenceField<T> = {
  value: T
  confidence: KnowledgeConfidenceLevel
  source: MetadataSource
  /** ISO date when this value was last affirmed or revised */
  revisedAt?: string
  notes?: string
}

export type RecommendedSessionTypes = {
  warmup: ConfidenceField<boolean>
  maintain: ConfidenceField<boolean>
  improve: ConfidenceField<boolean>
  intensive: ConfidenceField<boolean>
}

export type ScenarioMechanicalProfile = {
  movementRequirement?: ConfidenceField<LevelScale>
  clickingStyle?: ConfidenceField<string>
  trackingStyle?: ConfidenceField<string>
  switchingStyle?: ConfidenceField<string>
  targetSize?: ConfidenceField<TargetSizeScale>
  targetSpeed?: ConfidenceField<TargetSpeedScale>
  verticalMovement?: ConfidenceField<boolean>
  horizontalMovement?: ConfidenceField<boolean>
  precisionRequirement?: ConfidenceField<LevelScale>
  reactionRequirement?: ConfidenceField<LevelScale>
  smoothnessRequirement?: ConfidenceField<LevelScale>
  microAdjustments?: ConfidenceField<LevelScale>
  staticVsDynamic?: ConfidenceField<StaticDynamicScale>
}

export type ScenarioSessionProfile = {
  typicalDurationMinutes?: ConfidenceField<number>
  typicalFatigue?: ConfidenceField<FatigueCost>
}

/**
 * Rich knowledge profile for one aim-training scenario.
 * The intelligence layer owns description — not recommendation decisions.
 */
export type ScenarioIntelligenceProfile = {
  /** Normalized scenario key (stable across aliases) */
  scenarioId: string
  displayName: string
  platform: ScenarioPlatform
  creator?: ConfidenceField<string>
  version?: ConfidenceField<string>
  aliases: string[]
  /** When set, this scenario supersedes a deprecated name */
  replacementFor?: string
  status: ScenarioLifecycleStatus
  primarySkill: ConfidenceField<ScenarioCategory>
  secondarySkills: ConfidenceField<ScenarioCategory[]>
  difficulty?: ConfidenceField<number>
  mechanical: ScenarioMechanicalProfile
  session: ScenarioSessionProfile
  recommendedSessionTypes: RecommendedSessionTypes
  trainingTags: ConfidenceField<string[]>
  crossTrainingSkills: ConfidenceField<ScenarioCategory[]>
  knownNotes: ConfidenceField<string[]>
  overallConfidence: KnowledgeConfidenceLevel
  metadataSource: MetadataSource
}

/** Future: append-only evidence that can raise field confidence over time. */
export type ScenarioObservation = {
  id: string
  scenarioId: string
  observedAt: string
  source: MetadataSource
  evidence: string
  /** Profile field path informed, e.g. "mechanical.trackingStyle" */
  dimension?: string
  confidenceContribution: KnowledgeConfidenceLevel
}

export type ScenarioIntelligenceContext = {
  contextId: string
  profilesByScenario: Record<string, ScenarioIntelligenceProfile>
  /** Observations applied in this context (in-memory until persistence ships) */
  observations: ScenarioObservation[]
  contextNotes: string[]
}

export type BuildScenarioIntelligenceInput = {
  scenarioNames: string[]
  observations?: ScenarioObservation[]
}

export type AppendObservationInput = {
  context: ScenarioIntelligenceContext
  observation: ScenarioObservation
}
