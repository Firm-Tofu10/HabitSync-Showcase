import { describe, expect, it } from 'vitest'

import type { PracticeBlock } from '@/lib/analytics/session-context'

import { buildWarmupProfileV2 } from '../warmup-profile-v2'
import { adaptWarmupOptimizationForIntent } from './intent-adaptation'
import { buildWarmupDiminishingReturnsProfile } from './diminishing-returns'
import {
  buildPersonalWarmupSequence,
  formatWarmupSequenceLine,
} from './personal-sequence'
import { buildReadyToPlayAssessment } from './ready-to-play'
import {
  buildScenarioWarmupEffectiveness,
  getTopScenariosByCategory,
} from './scenario-effectiveness'
import { buildPersonalWarmupSummary } from './summary'

function block(
  id: string,
  scenarioName: string,
  category: PracticeBlock['category'],
  peakPos: number,
  firstForm: number,
  peakForm: number,
  fatigue = false
): PracticeBlock {
  return {
    blockId: id,
    scenarioId: 's1',
    scenarioName,
    category,
    startTime: '2026-06-11T22:00:00.000Z',
    endTime: '2026-06-11T22:15:00.000Z',
    sessionCount: 4,
    sessions: [],
    metricId: 'score',
    metricName: 'Score',
    metricUnit: 'points',
    metricDirection: 'higher_better',
    warmupProfile: {
      warmupSessionCount: Math.max(0, peakPos - 1),
      warmupDurationMinutes: 5,
      warmupPercentage: peakPos <= 1 ? 0 : 25,
    },
    peakProfile: {
      bestSession: null,
      bestMetricValues: {},
      peakPositionInBlock: peakPos,
    },
    fatigueProfile: {
      fatigueDetected: fatigue,
      postPeakDeclinePercent: fatigue ? -8 : null,
      sessionsAfterPeak: fatigue ? 2 : 0,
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

const blocks = [
  block('b1', 'Tile Frenzy Mini', 'clicking', 2, 96, 101),
  block('b2', 'Tile Frenzy Mini', 'clicking', 1, 99, 99),
  block('b3', 'Target Switching 360', 'switching', 2, 13000, 13668),
  block('b4', 'Thin Aiming Long', 'tracking', 3, 1380, 1400),
  block('b5', 'iiTzTimmy - Smoothbot Switch Robots', 'switching', 1, 50, 51, true),
]

describe('warmup optimization', () => {
  it('ranks scenario effectiveness', () => {
    const scenarios = buildScenarioWarmupEffectiveness(blocks)
    expect(scenarios.length).toBeGreaterThan(0)
    expect(scenarios[0]!.effectivenessScore).toBeGreaterThan(0)
    expect(
      getTopScenariosByCategory(scenarios, 'clicking')[0]?.scenarioName
    ).toBe('Tile Frenzy Mini')
  })

  it('builds a personal warm-up sequence', () => {
    const warmupProfile = buildWarmupProfileV2({
      practiceBlocks: blocks,
      categorySignals: [],
    })
    const diminishing = buildWarmupDiminishingReturnsProfile(blocks)
    const sequence = buildPersonalWarmupSequence({
      practiceBlocks: blocks,
      warmupProfile,
      readinessScore: 55,
      readinessState: 'WARMING_UP',
      readinessConfidence: 'medium',
      diminishingReturns: diminishing,
    })

    expect(sequence.steps.length).toBeGreaterThan(0)
    expect(sequence.totalRuns).toBeGreaterThan(0)
    expect(sequence.estimatedReadinessScore).toBeGreaterThan(55)
    expect(formatWarmupSequenceLine(sequence.steps[0]!)).toMatch(/x\d+/)
  })

  it('detects diminishing returns stop point', () => {
    const profile = buildWarmupDiminishingReturnsProfile(blocks)
    expect(profile.recommendedStopPoint).toBeGreaterThanOrEqual(1)
    expect(profile.recommendedStopPoint).toBeLessThanOrEqual(6)
  })

  it('assesses ready-to-play states', () => {
    const warmupProfile = buildWarmupProfileV2({
      practiceBlocks: blocks,
      categorySignals: [],
    })
    const diminishing = buildWarmupDiminishingReturnsProfile(blocks)
    const sequence = buildPersonalWarmupSequence({
      practiceBlocks: blocks,
      warmupProfile,
      readinessScore: 72,
      readinessState: 'READY',
      readinessConfidence: 'high',
      diminishingReturns: diminishing,
    })

    const ready = buildReadyToPlayAssessment({
      readiness: {
        state: 'READY',
        score: 72,
        confidence: 'high',
        evidence: [],
        referenceDate: '2026-06-11',
      },
      sequence,
      diminishingReturns: diminishing,
      warmupProfile,
    })

    expect(ready.state).toBe('READY')
    expect(ready.explanations.length).toBeGreaterThan(0)
  })

  it('adapts warm-up planning to training intent', () => {
    const summary = buildPersonalWarmupSummary({
      practiceBlocks: blocks,
      warmupProfile: buildWarmupProfileV2({ practiceBlocks: blocks, categorySignals: [] }),
      readiness: {
        state: 'WARMING_UP',
        score: 58,
        confidence: 'medium',
        evidence: [],
        referenceDate: '2026-06-11',
      },
      intent: 'MAINTAIN',
    })

    expect(summary.intentAdaptation.intent).toBe('MAINTAIN')
    expect(summary.intentAdaptation.sequence.totalRuns).toBeLessThanOrEqual(
      summary.sequence.totalRuns
    )

    const warmupIntent = adaptWarmupOptimizationForIntent({
      intent: 'WARMUP',
      sequence: summary.sequence,
      readyToPlay: summary.readyToPlay,
      recommendedStopPoint: summary.diminishingReturns.recommendedStopPoint,
    })
    expect(warmupIntent.guidanceLines.length).toBeGreaterThan(0)
  })
})
