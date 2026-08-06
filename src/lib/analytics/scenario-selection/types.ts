import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { ScenarioIntelligenceContext, ScenarioIntelligenceProfile } from '@/lib/analytics/scenario-intelligence/types'
import type {
  PrescriptionModifier,
  RecommendationTranslationPlan,
  SequencingPreference,
} from '@/lib/analytics/recommendation-translation/types'
import type { PracticeRecommendation } from '@/lib/analytics/practice-recommendations'
import type { TrainingIntent } from '@/lib/training-intent/types'

/**
 * Pool tier — groups scenarios that satisfy the same coaching objective.
 * Future: user favorites, community packs, and difficulty progression map to tiers.
 */
export type ScenarioPoolTier =
  | 'primary'
  | 'secondary'
  | 'advanced'
  | 'warmup'
  | 'maintain'
  | 'competition'

export type ScenarioPoolEntrySource =
  | 'catalog'
  | 'recommendation'
  | 'user'
  | 'community'

export type ScenarioPoolEntry = {
  scenarioName: string
  tier: ScenarioPoolTier
  source: ScenarioPoolEntrySource
}

/** Scenarios that can satisfy a category-level coaching objective. */
export type ScenarioPool = {
  poolId: string
  category: ScenarioCategory
  entries: ScenarioPoolEntry[]
}

export type ScenarioSelection = {
  selectedScenario: string
  tier: ScenarioPoolTier
  poolId: string
  alternatives: string[]
  selectionReason: string
}

export type DiversifiedRecommendation = {
  recommendation: PracticeRecommendation
  prescriptionModifier: PrescriptionModifier
  translationNote?: string
  pool: ScenarioPool
  selection: ScenarioSelection
  /** Resolved knowledge profile for selected scenario (Phase 6C). */
  scenarioProfile?: ScenarioIntelligenceProfile
}

/** Output of the Scenario Diversity Layer (Phase 6B). */
export type ScenarioSelectionPlan = {
  intent: TrainingIntent
  translationStrategyId: string
  selectionStrategyId: string
  diversifiedRecommendations: DiversifiedRecommendation[]
  /** Practice recommendations with resolved scenario(s) for prescription/UI. */
  recommendations: PracticeRecommendation[]
  sequencingPreference: SequencingPreference
  summaryNotes: string[]
  /** Scenario knowledge context consumed by selection (Phase 6C). */
  intelligence?: ScenarioIntelligenceContext
}

export type ScenarioSelectionInput = {
  translationPlan: RecommendationTranslationPlan
  /** When omitted, built from translation plan inside applyScenarioSelection. */
  intelligenceContext?: ScenarioIntelligenceContext
  logs?: LogDisplayRecord[]
  referenceDate?: string
}
