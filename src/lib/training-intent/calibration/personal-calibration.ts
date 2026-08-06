import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { ReadinessProfile } from '../types'
import type { WarmupProfileV2 } from '../warmup-profile-v2'
import { computeReadinessAccuracy } from './readiness-outcome'
import type {
  PersonalReadinessCalibration,
  ReadinessOutcome,
  WarmupEffectivenessProfile,
} from './types'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Learn personal readiness ranges from validated historical outcomes.
 */
export function buildPersonalReadinessCalibration(input: {
  outcomes: ReadinessOutcome[]
  warmupProfile: WarmupProfileV2
  currentReadiness: ReadinessProfile
  referenceDate?: string
}): PersonalReadinessCalibration {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)

  const scores = input.outcomes.map((outcome) => outcome.predictedScore)
  const typicalScoreMin =
    scores.length > 0 ? Math.min(...scores) : Math.max(0, input.currentReadiness.score - 15)
  const typicalScoreMax =
    scores.length > 0 ? Math.max(...scores) : Math.min(100, input.currentReadiness.score + 15)

  const reliability = computeReadinessAccuracy(input.outcomes)

  return {
    typicalScoreMin: clamp(typicalScoreMin, 0, 100),
    typicalScoreMax: clamp(typicalScoreMax, 0, 100),
    typicalWarmupSessions:
      input.warmupProfile.overallAverageWarmupSessions ??
      input.warmupProfile.typicalPeakTiming,
    readinessReliability: reliability,
    validatedOutcomeCount: input.outcomes.length,
    referenceDate,
  }
}

export function scoreWithinPersonalRange(
  score: number,
  calibration: PersonalReadinessCalibration
): boolean {
  return score >= calibration.typicalScoreMin && score <= calibration.typicalScoreMax
}

export function adjustConfidenceForCalibration(input: {
  baseConfidence: ReadinessProfile['confidence']
  calibration: PersonalReadinessCalibration
  effectiveness: WarmupEffectivenessProfile
}): { confidence: ReadinessProfile['confidence']; explanations: string[] } {
  const explanations: string[] = []
  let level = input.baseConfidence

  if (input.calibration.validatedOutcomeCount >= 5) {
    if (input.calibration.readinessReliability >= 70) {
      level = bumpConfidence(level, 1)
      explanations.push(
        `Historical readiness predictions aligned ${input.calibration.readinessReliability}% of the time.`
      )
    } else if (input.calibration.readinessReliability < 45) {
      level = bumpConfidence(level, -1)
      explanations.push(
        `Historical alignment is ${input.calibration.readinessReliability}% — predictions may need more warm-up data.`
      )
    }
  } else {
    explanations.push(
      `Limited validation history (${input.calibration.validatedOutcomeCount} blocks) — confidence stays conservative.`
    )
  }

  if (input.effectiveness.overallEffectivenessScore >= 60) {
    explanations.push(
      `Warm-up effectiveness score: ${input.effectiveness.overallEffectivenessScore}/100.`
    )
  } else if (input.effectiveness.sampleBlockCount >= 3) {
    level = bumpConfidence(level, -1)
    explanations.push(
      `Warm-up blocks show modest score lift — allow extra activation runs.`
    )
  }

  if (input.calibration.typicalWarmupSessions !== null) {
    explanations.push(
      `Your typical warm-up length: ~${input.calibration.typicalWarmupSessions.toFixed(1)} session(s) before peak.`
    )
  }

  return { confidence: level, explanations }
}

function bumpConfidence(
  current: ReadinessProfile['confidence'],
  delta: number
): ReadinessProfile['confidence'] {
  const order: ReadinessProfile['confidence'][] = ['low', 'medium', 'high']
  const index = order.indexOf(current)
  return order[clamp(index + delta, 0, order.length - 1)]!
}
