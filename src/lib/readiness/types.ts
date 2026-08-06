import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { ConsistencyResult } from '@/lib/consistency'
import type { HabitHealthResult, HealthState } from '@/lib/health'
import type { FormStatus, PerformanceResult } from '@/lib/performance'
import type { SkillResult } from '@/lib/skill'
import type {
  TrainingIntent,
  TrainingIntentResult,
} from '@/lib/training-intent/types'

export const READINESS_ENGINE_VERSION = 'readiness-v1'

export type ReadinessState =
  | 'PEAK'
  | 'READY'
  | 'WARMING_UP'
  | 'COLD'
  | 'FATIGUED'

export type ReadinessEvaluationContext = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string
}

export type SessionContextSignal = {
  category: string
  warmupPercent: number | null
  fatigueRate: number | null
  sessionSampleCount: number
}

export type HabitReadinessSignals = {
  trainingIntent: TrainingIntentResult
  consistency: ConsistencyResult
  health: HabitHealthResult
  performance: PerformanceResult
  skill: SkillResult
  sessionContext?: SessionContextSignal[]
}

export type ReadinessMetricComponent = {
  id: string
  labelKey: string
  rawValue: number | string | null
  explanation: string
}

export type ReadinessEvidence = {
  evaluatedAt: string
  components: ReadinessMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

export type ReadinessResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  readinessScore: number
  readinessState: ReadinessState
  confidence: number

  inputsSummary: {
    intent: TrainingIntent
    dominantFormStatus: FormStatus | null
    attendanceRate30d: number
    healthState: HealthState
    sessionContextSampleCount: number
  }

  evidence: ReadinessEvidence
  engineVersion: string
}
