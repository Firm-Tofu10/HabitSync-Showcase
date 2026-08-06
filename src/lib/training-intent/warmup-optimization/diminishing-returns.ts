import type { PracticeBlock } from '@/lib/analytics/session-context'

import type { WarmupDiminishingReturnsProfile } from './types'

function percentile(values: number[], pct: number): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1)
  )
  return sorted[index] ?? null
}

function marginalImprovementAtRun(
  blocks: PracticeBlock[],
  runIndex: number
): number | null {
  const improvements: number[] = []

  for (const block of blocks) {
    const peakPos = block.peakProfile.peakPositionInBlock
    if (peakPos === null || peakPos < runIndex) continue
    const first = block.formProfile.firstAttemptForm
    const peak = block.formProfile.blockPeakForm
    if (first === null || peak === null || first === 0) continue
    improvements.push(((peak - first) / Math.abs(first)) * 100)
  }

  if (improvements.length === 0) return null
  return improvements.reduce((sum, value) => sum + value, 0) / improvements.length
}

/**
 * Detect when additional warm-up runs historically provide diminishing benefit.
 */
export function buildWarmupDiminishingReturnsProfile(
  practiceBlocks: PracticeBlock[]
): WarmupDiminishingReturnsProfile {
  const peakPositions = practiceBlocks
    .map((block) => block.peakProfile.peakPositionInBlock)
    .filter((value): value is number => value !== null)

  const fatigueOnset = practiceBlocks
    .filter((block) => block.fatigueProfile.fatigueDetected)
    .map((block) =>
      block.peakProfile.peakPositionInBlock !== null
        ? block.peakProfile.peakPositionInBlock +
          block.fatigueProfile.sessionsAfterPeak
        : block.sessionCount
    )

  const readinessPlateauRuns = percentile(peakPositions, 80)
  const scorePlateauRuns = readinessPlateauRuns
  const fatigueOnsetRuns = percentile(fatigueOnset, 50)

  const marginalGainThresholdPercent = 3
  let recommendedStopPoint = readinessPlateauRuns ?? 3

  for (let run = 2; run <= 6; run += 1) {
    const marginal = marginalImprovementAtRun(practiceBlocks, run)
    if (marginal !== null && marginal < marginalGainThresholdPercent) {
      recommendedStopPoint = Math.min(recommendedStopPoint, run - 1)
      break
    }
  }

  if (fatigueOnsetRuns !== null) {
    recommendedStopPoint = Math.min(recommendedStopPoint, fatigueOnsetRuns)
  }

  recommendedStopPoint = Math.max(1, Math.min(6, Math.round(recommendedStopPoint)))

  const warnings: string[] = []
  if (
    fatigueOnsetRuns !== null &&
    fatigueOnsetRuns <= recommendedStopPoint + 1
  ) {
    warnings.push(
      `Fatigue often appears after ~${Math.round(fatigueOnsetRuns)} run(s) — stop before quality drops.`
    )
  }
  if (readinessPlateauRuns !== null && readinessPlateauRuns <= 3) {
    warnings.push(
      `Most peaks occur by run ${Math.round(readinessPlateauRuns)} — extra activation may be unnecessary.`
    )
  }
  if (practiceBlocks.length < 5) {
    warnings.push('Limited block history — stop-point estimate may refine with more sessions.')
  }

  return {
    readinessPlateauRuns,
    scorePlateauRuns,
    fatigueOnsetRuns,
    recommendedStopPoint,
    marginalGainThresholdPercent,
    warnings,
    sampleBlockCount: practiceBlocks.length,
  }
}
