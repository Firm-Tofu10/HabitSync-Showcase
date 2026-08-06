import type { PracticeBlock } from '@/lib/analytics/session-context'

import type {
  CategoryWarmupEffectiveness,
  WarmupEffectivenessProfile,
} from './types'

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function scoreImprovement(block: PracticeBlock): number | null {
  const first = block.formProfile.firstAttemptForm
  const peak = block.formProfile.blockPeakForm
  if (first === null || peak === null || first === 0) return null
  return ((peak - first) / Math.abs(first)) * 100
}

function readinessGainSessions(block: PracticeBlock): number {
  const peakPos = block.peakProfile.peakPositionInBlock
  if (peakPos === null) return block.warmupProfile.warmupSessionCount
  return Math.max(0, peakPos - block.warmupProfile.warmupSessionCount)
}

function isEffectiveWarmup(block: PracticeBlock): boolean {
  const improvement = scoreImprovement(block)
  return (
    block.warmupProfile.warmupSessionCount > 0 &&
    (improvement ?? 0) >= 5 &&
    !block.fatigueProfile.fatigueDetected
  )
}

/**
 * Measure warm-up effectiveness from historical practice blocks.
 */
export function buildWarmupEffectivenessProfile(
  practiceBlocks: PracticeBlock[]
): WarmupEffectivenessProfile {
  const byCategory = new Map<
    string,
    {
      readinessGains: number[]
      improvements: number[]
      effective: number
      total: number
    }
  >()

  for (const block of practiceBlocks) {
    const bucket = byCategory.get(block.category) ?? {
      readinessGains: [],
      improvements: [],
      effective: 0,
      total: 0,
    }
    bucket.readinessGains.push(readinessGainSessions(block))
    const improvement = scoreImprovement(block)
    if (improvement !== null) bucket.improvements.push(improvement)
    if (isEffectiveWarmup(block)) bucket.effective += 1
    bucket.total += 1
    byCategory.set(block.category, bucket)
  }

  const categories: CategoryWarmupEffectiveness[] = Array.from(
    byCategory.entries()
  ).map(([category, bucket]) => ({
    category: category as CategoryWarmupEffectiveness['category'],
    averageReadinessGainSessions: average(bucket.readinessGains),
    averageScoreImprovementPercent: average(bucket.improvements),
    effectiveWarmupRate:
      bucket.total === 0 ? 0 : Math.round((bucket.effective / bucket.total) * 100),
    sampleBlockCount: bucket.total,
  }))

  const allGains = practiceBlocks.map((block) => readinessGainSessions(block))
  const allImprovements = practiceBlocks
    .map((block) => scoreImprovement(block))
    .filter((value): value is number => value !== null)
  const effectiveCount = practiceBlocks.filter((block) =>
    isEffectiveWarmup(block)
  ).length

  const overallEffectivenessScore =
    practiceBlocks.length === 0
      ? 0
      : Math.round(
          ((effectiveCount / practiceBlocks.length) * 60 +
            Math.min(40, Math.max(0, (average(allImprovements) ?? 0) * 2))) *
            1
        )

  return {
    categories,
    overallReadinessGainSessions: average(allGains),
    overallScoreImprovementPercent: average(allImprovements),
    overallEffectivenessScore: Math.min(100, overallEffectivenessScore),
    sampleBlockCount: practiceBlocks.length,
  }
}
