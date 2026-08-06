import type { PracticeBlock } from '@/lib/analytics/session-context'

import type { WarmupProfileV2 } from '../warmup-profile-v2'
import type { ReadinessState } from '../types'
import type {
  CategoryReadinessSnapshot,
  ReadinessOutcome,
  SessionOutcomeQuality,
} from './types'

function predictStateFromWarmup(warmupPercentage: number): ReadinessState {
  if (warmupPercentage <= 25) return 'READY'
  if (warmupPercentage <= 45) return 'WARMING_UP'
  if (warmupPercentage >= 60) return 'COLD'
  return 'WARMING_UP'
}

function predictScoreFromWarmup(warmupPercentage: number): number {
  if (warmupPercentage <= 20) return 80
  if (warmupPercentage <= 35) return 68
  if (warmupPercentage <= 50) return 52
  return 38
}

function blockDate(block: PracticeBlock): string {
  return block.startTime.slice(0, 10)
}

function measureScoreImprovement(block: PracticeBlock): number | null {
  const first = block.formProfile.firstAttemptForm
  const peak = block.formProfile.blockPeakForm
  if (first === null || peak === null || first === 0) return null
  return ((peak - first) / Math.abs(first)) * 100
}

function measureSessionOutcome(block: PracticeBlock): SessionOutcomeQuality {
  const improvement = measureScoreImprovement(block)
  const peakEarly =
    block.peakProfile.peakPositionInBlock !== null &&
    block.peakProfile.peakPositionInBlock <= Math.max(1, Math.ceil(block.sessionCount * 0.4))

  if (block.fatigueProfile.fatigueDetected && (improvement ?? 0) < 0) {
    return 'weak'
  }

  if (peakEarly && (improvement ?? 0) >= 5) {
    return 'strong'
  }

  if ((improvement ?? 0) >= 10 || peakEarly) {
    return 'strong'
  }

  if ((improvement ?? 0) < -5 || block.warmupProfile.warmupPercentage >= 60) {
    return 'weak'
  }

  return 'moderate'
}

function isAligned(
  predicted: ReadinessState,
  outcome: SessionOutcomeQuality
): boolean {
  const readyStates: ReadinessState[] = ['READY', 'PEAK']
  const coldStates: ReadinessState[] = ['COLD', 'WARMING_UP']

  if (readyStates.includes(predicted) && outcome === 'strong') return true
  if (coldStates.includes(predicted) && outcome === 'weak') return true
  if (predicted === 'WARMING_UP' && outcome === 'moderate') return true
  if (predicted === 'FATIGUED' && outcome === 'weak') return true
  if (predicted === 'READY' && outcome === 'moderate') return true
  return false
}

function buildCategoryReadiness(
  block: PracticeBlock,
  warmupProfile: WarmupProfileV2
): CategoryReadinessSnapshot {
  const historical = warmupProfile.categories.find(
    (item) => item.category === block.category
  )
  const warmupPct =
    historical?.averageWarmupPercentage ?? block.warmupProfile.warmupPercentage

  return {
    category: block.category,
    predictedState: predictStateFromWarmup(warmupPct),
    warmupSessionCount:
      historical?.averageAttemptsBeforeReady ??
      block.warmupProfile.warmupSessionCount,
    warmupPercentage: warmupPct,
  }
}

/**
 * Derive readiness outcomes by comparing pre-block readiness signals to block results.
 */
export function buildReadinessOutcomes(input: {
  practiceBlocks: PracticeBlock[]
  warmupProfile: WarmupProfileV2
  maxOutcomes?: number
}): ReadinessOutcome[] {
  const sorted = [...input.practiceBlocks].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  )

  const outcomes: ReadinessOutcome[] = []

  for (const block of sorted) {
    const categoryReadiness = buildCategoryReadiness(block, input.warmupProfile)
    const sessionOutcome = measureSessionOutcome(block)
    const predictedState = predictStateFromWarmup(
      block.warmupProfile.warmupPercentage
    )
    const predictedScore = predictScoreFromWarmup(
      block.warmupProfile.warmupPercentage
    )
    const scoreImprovementPercent = measureScoreImprovement(block)

    outcomes.push({
      outcomeId: `outcome:${block.blockId}`,
      date: blockDate(block),
      category: block.category,
      blockId: block.blockId,
      predictedScore,
      predictedState,
      categoryReadiness,
      sessionOutcome,
      aligned: isAligned(predictedState, sessionOutcome),
      scoreImprovementPercent,
      evidence: [
        `Warm-up share: ${block.warmupProfile.warmupPercentage.toFixed(1)}%`,
        `Peak position: ${block.peakProfile.peakPositionInBlock ?? 'n/a'}`,
        `Outcome: ${sessionOutcome}`,
      ],
    })
  }

  const limit = input.maxOutcomes ?? 50
  return outcomes.slice(-limit)
}

export function computeReadinessAccuracy(outcomes: ReadinessOutcome[]): number {
  if (outcomes.length === 0) return 0
  const aligned = outcomes.filter((outcome) => outcome.aligned).length
  return Math.round((aligned / outcomes.length) * 100)
}

export { predictStateFromWarmup, measureSessionOutcome }
