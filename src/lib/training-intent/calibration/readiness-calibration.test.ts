import { describe, expect, it } from 'vitest'

import type { PracticeBlock } from '@/lib/analytics/session-context'

import { buildWarmupProfileV2 } from '../warmup-profile-v2'
import {
  buildCalibratedReadinessProfile,
  buildReadinessCalibrationSummary,
} from './calibrated-readiness'
import { buildReadinessOutcomes, computeReadinessAccuracy } from './readiness-outcome'
import { buildWarmupEffectivenessProfile } from './warmup-effectiveness'
import { buildPersonalReadinessCalibration } from './personal-calibration'

function block(
  id: string,
  category: PracticeBlock['category'],
  warmupPct: number,
  warmupCount: number,
  peakPos: number,
  firstForm: number,
  peakForm: number
): PracticeBlock {
  return {
    blockId: id,
    scenarioId: 's1',
    scenarioName: 'Scenario',
    category,
    startTime: '2026-06-08T10:00:00.000Z',
    endTime: '2026-06-08T10:15:00.000Z',
    sessionCount: 4,
    sessions: [],
    metricId: 'score',
    metricName: 'Score',
    metricUnit: 'points',
    metricDirection: 'higher_better',
    warmupProfile: {
      warmupSessionCount: warmupCount,
      warmupDurationMinutes: 5,
      warmupPercentage: warmupPct,
    },
    peakProfile: {
      bestSession: null,
      bestMetricValues: {},
      peakPositionInBlock: peakPos,
    },
    fatigueProfile: {
      fatigueDetected: false,
      postPeakDeclinePercent: null,
      sessionsAfterPeak: 0,
    },
    consistencyProfile: {
      variance: null,
      standardDeviation: null,
      scoreSpread: null,
    },
    formProfile: {
      blockPeakForm: peakForm,
      blockAverageForm: (firstForm + peakForm) / 2,
      firstAttemptForm: firstForm,
    },
  }
}

describe('readiness calibration', () => {
  const blocks = [
    block('b1', 'tracking', 15, 1, 1, 80, 95),
    block('b2', 'clicking', 55, 3, 3, 70, 78),
    block('b3', 'tracking', 20, 1, 2, 85, 98),
  ]

  const warmupProfile = buildWarmupProfileV2({
    practiceBlocks: blocks,
    categorySignals: [],
  })

  const baseReadiness = {
    state: 'READY' as const,
    score: 72,
    confidence: 'medium' as const,
    evidence: [],
    referenceDate: '2026-06-08',
  }

  it('builds readiness outcomes with alignment flags', () => {
    const outcomes = buildReadinessOutcomes({ practiceBlocks: blocks, warmupProfile })
    expect(outcomes.length).toBe(3)
    expect(outcomes.every((outcome) => typeof outcome.aligned === 'boolean')).toBe(true)
    expect(computeReadinessAccuracy(outcomes)).toBeGreaterThanOrEqual(0)
  })

  it('measures warm-up effectiveness', () => {
    const effectiveness = buildWarmupEffectivenessProfile(blocks)
    expect(effectiveness.sampleBlockCount).toBe(3)
    expect(effectiveness.overallEffectivenessScore).toBeGreaterThan(0)
    expect(effectiveness.categories.length).toBeGreaterThan(0)
  })

  it('builds personal calibration from outcomes', () => {
    const outcomes = buildReadinessOutcomes({ practiceBlocks: blocks, warmupProfile })
    const calibration = buildPersonalReadinessCalibration({
      outcomes,
      warmupProfile,
      currentReadiness: baseReadiness,
    })

    expect(calibration.validatedOutcomeCount).toBe(3)
    expect(calibration.typicalScoreMax).toBeGreaterThanOrEqual(calibration.typicalScoreMin)
  })

  it('calibrates confidence without changing base readiness score', () => {
    const calibrated = buildCalibratedReadinessProfile({
      baseReadiness,
      practiceBlocks: blocks,
      warmupProfile,
    })

    expect(calibrated.base.score).toBe(72)
    expect(calibrated.base.state).toBe('READY')
    expect(calibrated.calibratedConfidence).toBeTruthy()
    expect(calibrated.confidenceExplanations.length).toBeGreaterThan(0)

    const summary = buildReadinessCalibrationSummary(calibrated)
    expect(summary.readinessAccuracyPercent).toBeGreaterThanOrEqual(0)
    expect(summary.warmupEffectivenessScore).toBeGreaterThan(0)
    expect(summary.headline.length).toBeGreaterThan(0)
  })
})
