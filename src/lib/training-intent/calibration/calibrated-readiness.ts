import type { ReadinessProfile } from '../types'
import type { WarmupProfileV2 } from '../warmup-profile-v2'
import type { PracticeBlock } from '@/lib/analytics/session-context'

import {
  adjustConfidenceForCalibration,
  buildPersonalReadinessCalibration,
} from './personal-calibration'
import { buildReadinessOutcomes, computeReadinessAccuracy } from './readiness-outcome'
import type {
  CalibratedReadinessProfile,
  ReadinessCalibrationSummary,
} from './types'
import { buildWarmupEffectivenessProfile } from './warmup-effectiveness'

export type CalibratedReadinessInput = {
  baseReadiness: ReadinessProfile
  practiceBlocks: PracticeBlock[]
  warmupProfile: WarmupProfileV2
  referenceDate?: string
}

/**
 * Apply personal calibration on top of base readiness — does not alter score or state.
 */
export function buildCalibratedReadinessProfile(
  input: CalibratedReadinessInput
): CalibratedReadinessProfile {
  const outcomes = buildReadinessOutcomes({
    practiceBlocks: input.practiceBlocks,
    warmupProfile: input.warmupProfile,
  })

  const warmupEffectiveness = buildWarmupEffectivenessProfile(
    input.practiceBlocks
  )

  const personalCalibration = buildPersonalReadinessCalibration({
    outcomes,
    warmupProfile: input.warmupProfile,
    currentReadiness: input.baseReadiness,
    referenceDate: input.referenceDate,
  })

  const { confidence, explanations } = adjustConfidenceForCalibration({
    baseConfidence: input.baseReadiness.confidence,
    calibration: personalCalibration,
    effectiveness: warmupEffectiveness,
  })

  return {
    base: input.baseReadiness,
    calibratedConfidence: confidence,
    confidenceExplanations: explanations,
    personalCalibration,
    warmupEffectiveness,
    recentAccuracyPercent: computeReadinessAccuracy(outcomes),
  }
}

export function buildReadinessCalibrationSummary(
  calibrated: CalibratedReadinessProfile
): ReadinessCalibrationSummary {
  const headline =
    calibrated.recentAccuracyPercent >= 65
      ? 'Readiness predictions are aligning well with your recent sessions.'
      : calibrated.personalCalibration.validatedOutcomeCount < 3
        ? 'Collect more sessions to calibrate readiness predictions.'
        : 'Readiness calibration is learning — allow extra warm-up when uncertain.'

  return {
    readinessAccuracyPercent: calibrated.recentAccuracyPercent,
    warmupEffectivenessScore: calibrated.warmupEffectiveness.overallEffectivenessScore,
    calibratedConfidence: calibrated.calibratedConfidence,
    confidenceExplanations: calibrated.confidenceExplanations,
    validatedSessions: calibrated.personalCalibration.validatedOutcomeCount,
    typicalWarmupSessions: calibrated.personalCalibration.typicalWarmupSessions,
    headline,
  }
}
