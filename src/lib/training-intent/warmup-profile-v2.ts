import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { PracticeBlock, SessionContextSignal } from '@/lib/analytics/session-context'

export type CategoryWarmupStats = {
  category: ScenarioCategory
  averageAttemptsBeforeReady: number | null
  averageWarmupPercentage: number | null
  averagePeakPosition: number | null
  typicalFatigueSessionOffset: number | null
  sampleBlockCount: number
}

export type WarmupProfileV2 = {
  categories: CategoryWarmupStats[]
  fastestCategories: ScenarioCategory[]
  slowestCategories: ScenarioCategory[]
  typicalPeakTiming: number | null
  typicalFatigueTiming: number | null
  overallAverageWarmupSessions: number | null
  sampleBlockCount: number
}

export type WarmupProfileV2Input = {
  practiceBlocks: PracticeBlock[]
  categorySignals: SessionContextSignal[]
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function buildCategoryStatsFromSignals(
  signals: SessionContextSignal[]
): CategoryWarmupStats[] {
  return signals
    .filter((signal) => signal.scopeType === 'category')
    .map((signal) => ({
      category: signal.scopeId as ScenarioCategory,
      averageAttemptsBeforeReady: signal.averageWarmupSessions,
      averageWarmupPercentage: signal.averageWarmupPercentage,
      averagePeakPosition: signal.averagePeakPosition,
      typicalFatigueSessionOffset:
        signal.fatigueRate !== null && signal.fatigueRate > 0
          ? signal.averagePeakPosition !== null
            ? signal.averagePeakPosition + 2
            : 3
          : null,
      sampleBlockCount: signal.sampleBlockCount,
    }))
}

function buildCategoryStatsFromBlocks(
  blocks: PracticeBlock[]
): Map<ScenarioCategory, CategoryWarmupStats> {
  const byCategory = new Map<
    ScenarioCategory,
    {
      warmupSessions: number[]
      warmupPct: number[]
      peakPos: number[]
      fatigueOffset: number[]
    }
  >()

  for (const block of blocks) {
    const bucket = byCategory.get(block.category) ?? {
      warmupSessions: [],
      warmupPct: [],
      peakPos: [],
      fatigueOffset: [],
    }
    bucket.warmupSessions.push(block.warmupProfile.warmupSessionCount)
    bucket.warmupPct.push(block.warmupProfile.warmupPercentage)
    if (block.peakProfile.peakPositionInBlock !== null) {
      bucket.peakPos.push(block.peakProfile.peakPositionInBlock)
    }
    if (block.fatigueProfile.fatigueDetected) {
      bucket.fatigueOffset.push(block.fatigueProfile.sessionsAfterPeak)
    }
    byCategory.set(block.category, bucket)
  }

  const result = new Map<ScenarioCategory, CategoryWarmupStats>()
  for (const [category, bucket] of byCategory.entries()) {
    result.set(category, {
      category,
      averageAttemptsBeforeReady: average(bucket.warmupSessions),
      averageWarmupPercentage: average(bucket.warmupPct),
      averagePeakPosition: average(bucket.peakPos),
      typicalFatigueSessionOffset: average(bucket.fatigueOffset),
      sampleBlockCount: bucket.warmupSessions.length,
    })
  }
  return result
}

/**
 * Personal warm-up learning profile — aggregates existing block/signal analytics only.
 */
export function buildWarmupProfileV2(input: WarmupProfileV2Input): WarmupProfileV2 {
  const fromSignals = buildCategoryStatsFromSignals(input.categorySignals)
  const fromBlocks = buildCategoryStatsFromBlocks(input.practiceBlocks)

  const categories: CategoryWarmupStats[] =
    fromSignals.length > 0
      ? fromSignals.map((signalStats) => {
          const blockStats = fromBlocks.get(signalStats.category)
          return blockStats ?? signalStats
        })
      : Array.from(fromBlocks.values())

  for (const [category, blockStats] of fromBlocks.entries()) {
    if (!categories.some((item) => item.category === category)) {
      categories.push(blockStats)
    }
  }

  const sortedByWarmup = [...categories]
    .filter((item) => item.averageWarmupPercentage !== null)
    .sort(
      (a, b) =>
        (a.averageWarmupPercentage ?? 99) - (b.averageWarmupPercentage ?? 99)
    )

  const peakTimings = categories
    .map((item) => item.averagePeakPosition)
    .filter((value): value is number => value !== null)
  const fatigueTimings = categories
    .map((item) => item.typicalFatigueSessionOffset)
    .filter((value): value is number => value !== null)

  return {
    categories,
    fastestCategories: sortedByWarmup.slice(0, 2).map((item) => item.category),
    slowestCategories: sortedByWarmup
      .slice(-2)
      .reverse()
      .map((item) => item.category),
    typicalPeakTiming: average(peakTimings),
    typicalFatigueTiming: average(fatigueTimings),
    overallAverageWarmupSessions: average(
      categories
        .map((item) => item.averageAttemptsBeforeReady)
        .filter((value): value is number => value !== null)
    ),
    sampleBlockCount: input.practiceBlocks.length,
  }
}

export function getCategoryWarmupStats(
  profile: WarmupProfileV2,
  category: ScenarioCategory
): CategoryWarmupStats | undefined {
  return profile.categories.find((item) => item.category === category)
}
