import type { ScenarioCategory } from '@/lib/analytics/classification/types'

import type { ReadinessConfidence, ReadinessProfile, ReadinessState } from '../types'

export type SessionOutcomeQuality = 'strong' | 'moderate' | 'weak'

export type CategoryReadinessSnapshot = {
  category: ScenarioCategory
  predictedState: ReadinessState
  warmupSessionCount: number
  warmupPercentage: number
}

/** Retrospective validation of a readiness prediction against block performance. */
export type ReadinessOutcome = {
  outcomeId: string
  date: string
  category: ScenarioCategory
  blockId: string
  predictedScore: number
  predictedState: ReadinessState
  categoryReadiness: CategoryReadinessSnapshot
  sessionOutcome: SessionOutcomeQuality
  aligned: boolean
  scoreImprovementPercent: number | null
  evidence: string[]
}

export type CategoryWarmupEffectiveness = {
  category: ScenarioCategory
  averageReadinessGainSessions: number | null
  averageScoreImprovementPercent: number | null
  effectiveWarmupRate: number
  sampleBlockCount: number
}

export type WarmupEffectivenessProfile = {
  categories: CategoryWarmupEffectiveness[]
  overallReadinessGainSessions: number | null
  overallScoreImprovementPercent: number | null
  overallEffectivenessScore: number
  sampleBlockCount: number
}

export type PersonalReadinessCalibration = {
  typicalScoreMin: number
  typicalScoreMax: number
  typicalWarmupSessions: number | null
  readinessReliability: number
  validatedOutcomeCount: number
  referenceDate: string
}

export type CalibratedReadinessProfile = {
  base: ReadinessProfile
  calibratedConfidence: ReadinessConfidence
  confidenceExplanations: string[]
  personalCalibration: PersonalReadinessCalibration
  warmupEffectiveness: WarmupEffectivenessProfile
  recentAccuracyPercent: number
}

export type ReadinessCalibrationSummary = {
  readinessAccuracyPercent: number
  warmupEffectivenessScore: number
  calibratedConfidence: ReadinessConfidence
  confidenceExplanations: string[]
  validatedSessions: number
  typicalWarmupSessions: number | null
  headline: string
}
