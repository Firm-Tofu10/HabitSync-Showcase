import type { ActivityArchetypeId } from '@/lib/archetypes/types'

/** User-selected objective for the current training session. */
export type TrainingIntent = 'WARMUP' | 'IMPROVE' | 'MAINTAIN' | 'INTENSIVE'

export type TrainingIntentDefinition = {
  id: TrainingIntent
  label: string
  description: string
  goal: string
}

export const TRAINING_INTENT_DEFINITIONS: TrainingIntentDefinition[] = [
  {
    id: 'WARMUP',
    label: 'Warm-up',
    description: 'Prepare for immediate gameplay.',
    goal: 'Reach readiness with minimal drills before playing.',
  },
  {
    id: 'IMPROVE',
    label: 'Improve',
    description: 'Long-term skill improvement.',
    goal: 'Address weaknesses and build durable form.',
  },
  {
    id: 'MAINTAIN',
    label: 'Maintain',
    description: 'Preserve skill with minimal time.',
    goal: 'Minimum effective practice to prevent decay.',
  },
  {
    id: 'INTENSIVE',
    label: 'Intensive',
    description: 'Maximize improvement regardless of effort.',
    goal: 'High-volume focused practice with recovery awareness.',
  },
]

/** Archetype-compatible intent configuration (future expansion). */
export type TrainingIntentProfile = {
  archetypeId: ActivityArchetypeId
  supportedIntents: TrainingIntent[]
  defaultIntent: TrainingIntent
  intentAliases?: Partial<Record<TrainingIntent, string>>
}

export type ReadinessState =
  | 'COLD'
  | 'WARMING_UP'
  | 'READY'
  | 'PEAK'
  | 'FATIGUED'

export type ReadinessConfidence = 'low' | 'medium' | 'high'

export type ReadinessProfile = {
  state: ReadinessState
  score: number
  confidence: ReadinessConfidence
  evidence: string[]
  referenceDate: string
}

export const TRAINING_INTENT_ENGINE_VERSION = 'training-intent-v1'

export type FatigueTolerance = 'low' | 'moderate' | 'high'

export type ScenarioPreference = 'familiar' | 'weakness_aligned' | 'challenging'

export type PerformanceVarianceBand = 'narrow' | 'standard' | 'wide'

/** Deterministic planning parameters consumed by Readiness and Coaching. */
export type IntentPlanningParameters = {
  volumeBias: number
  fatigueTolerance: FatigueTolerance
  scenarioPreference: ScenarioPreference
  performanceVarianceBand: PerformanceVarianceBand
  maxSuggestedRuns?: number
}

export type TrainingIntentEvaluationContext = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string
}

export type HabitTrainingIntentSignals = {
  selectedIntent: TrainingIntent
  /** When true, confidence is 100 (user explicitly selected). */
  userDeclared?: boolean
  archetypeGoalHints?: Record<string, string | number | null>
}

export type TrainingIntentMetricComponent = {
  id: string
  labelKey: string
  rawValue: number | string | null
  explanation: string
}

export type TrainingIntentEvidence = {
  evaluatedAt: string
  userDeclared: boolean
  components: TrainingIntentMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type TrainingIntentResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  intent: TrainingIntent
  profile: IntentPlanningParameters
  confidence: number

  evidence: TrainingIntentEvidence
  engineVersion: string
}
