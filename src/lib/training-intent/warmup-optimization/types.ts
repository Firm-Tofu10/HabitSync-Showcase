import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { ReadinessConfidence } from '../types'

export type ScenarioWarmupEffectiveness = {
  scenarioName: string
  category: ScenarioCategory
  averageAttemptsBeforePeak: number | null
  averageReadinessGain: number | null
  averageScoreImprovementPercent: number | null
  fatigueTendency: number
  reliability: number
  effectivenessScore: number
  sampleBlockCount: number
}

export type WarmupSequenceStep = {
  scenarioName: string
  category: ScenarioCategory
  repetitions: number
  rationale: string
}

export type PersonalWarmupSequence = {
  steps: WarmupSequenceStep[]
  totalRuns: number
  estimatedReadinessScore: number
  estimatedReadinessConfidence: ReadinessConfidence
  headline: string
}

export type WarmupDiminishingReturnsProfile = {
  readinessPlateauRuns: number | null
  scorePlateauRuns: number | null
  fatigueOnsetRuns: number | null
  recommendedStopPoint: number
  marginalGainThresholdPercent: number
  warnings: string[]
  sampleBlockCount: number
}

export type ReadyToPlayState =
  | 'NOT_READY'
  | 'ALMOST_READY'
  | 'READY'
  | 'OVERWARMED'

export type ReadyToPlayAssessment = {
  state: ReadyToPlayState
  explanations: string[]
  additionalRunsRecommended: number
  stopAfterRuns: number | null
}

export type IntentWarmupAdaptation = {
  intent: import('../types').TrainingIntent
  sequence: PersonalWarmupSequence
  readyToPlay: ReadyToPlayAssessment
  guidanceLines: string[]
}

export type PersonalWarmupSummary = {
  sequence: PersonalWarmupSequence
  readyToPlay: ReadyToPlayAssessment
  diminishingReturns: WarmupDiminishingReturnsProfile
  topScenarios: ScenarioWarmupEffectiveness[]
  slowestCategories: ScenarioCategory[]
  fastestCategories: ScenarioCategory[]
  intentAdaptation: IntentWarmupAdaptation
  headline: string
}

export type PersonalWarmupOptimizationInput = {
  practiceBlocks: import('@/lib/analytics/session-context').PracticeBlock[]
  warmupProfile: import('../warmup-profile-v2').WarmupProfileV2
  readinessScore: number
  readinessState: import('../types').ReadinessState
  readinessConfidence: ReadinessConfidence
  intent: import('../types').TrainingIntent
  suggestedScenarios?: string[]
  priorityCategories?: ScenarioCategory[]
}
