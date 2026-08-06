import type { PracticeBlock } from '@/lib/analytics/session-context'

import type { ScenarioWarmupEffectiveness } from './types'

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

function readinessGain(block: PracticeBlock): number {
  const peakPos = block.peakProfile.peakPositionInBlock
  if (peakPos === null) return block.warmupProfile.warmupSessionCount
  return Math.max(0, peakPos - 1)
}

function computeEffectivenessScore(input: {
  sampleBlockCount: number
  averageAttemptsBeforePeak: number | null
  averageScoreImprovementPercent: number | null
  fatigueTendency: number
}): number {
  const sampleFactor = Math.min(1, input.sampleBlockCount / 5)
  const speedFactor =
    input.averageAttemptsBeforePeak !== null
      ? Math.max(0, Math.min(1, 1 - (input.averageAttemptsBeforePeak - 1) / 4))
      : 0.25
  const improvementFactor = Math.min(
    1,
    Math.max(0, (input.averageScoreImprovementPercent ?? 0) / 12)
  )
  const fatigueFactor = 1 - input.fatigueTendency

  const raw =
    speedFactor * 30 +
    improvementFactor * 35 +
    fatigueFactor * 20 +
    sampleFactor * 15

  return Math.min(100, Math.round(raw))
}

function computeReliability(sampleBlockCount: number): number {
  if (sampleBlockCount >= 8) return 90
  if (sampleBlockCount >= 5) return 75
  if (sampleBlockCount >= 3) return 60
  if (sampleBlockCount >= 1) return 40
  return 0
}

/**
 * Rank scenarios by personal warm-up effectiveness from practice blocks.
 */
export function buildScenarioWarmupEffectiveness(
  practiceBlocks: PracticeBlock[]
): ScenarioWarmupEffectiveness[] {
  const byScenario = new Map<
    string,
    {
      category: PracticeBlock['category']
      peakPositions: number[]
      readinessGains: number[]
      improvements: number[]
      fatigueCount: number
      total: number
    }
  >()

  for (const block of practiceBlocks) {
    const bucket = byScenario.get(block.scenarioName) ?? {
      category: block.category,
      peakPositions: [],
      readinessGains: [],
      improvements: [],
      fatigueCount: 0,
      total: 0,
    }

    if (block.peakProfile.peakPositionInBlock !== null) {
      bucket.peakPositions.push(block.peakProfile.peakPositionInBlock)
    }
    bucket.readinessGains.push(readinessGain(block))
    const improvement = scoreImprovement(block)
    if (improvement !== null) bucket.improvements.push(improvement)
    if (block.fatigueProfile.fatigueDetected) bucket.fatigueCount += 1
    bucket.total += 1
    byScenario.set(block.scenarioName, bucket)
  }

  return Array.from(byScenario.entries())
    .map(([scenarioName, bucket]) => {
      const fatigueTendency =
        bucket.total === 0 ? 0 : bucket.fatigueCount / bucket.total
      const averageAttemptsBeforePeak = average(bucket.peakPositions)

      return {
        scenarioName,
        category: bucket.category,
        averageAttemptsBeforePeak,
        averageReadinessGain: average(bucket.readinessGains),
        averageScoreImprovementPercent: average(bucket.improvements),
        fatigueTendency,
        reliability: computeReliability(bucket.total),
        effectivenessScore: computeEffectivenessScore({
          sampleBlockCount: bucket.total,
          averageAttemptsBeforePeak,
          averageScoreImprovementPercent: average(bucket.improvements),
          fatigueTendency,
        }),
        sampleBlockCount: bucket.total,
      }
    })
    .sort((a, b) => b.effectivenessScore - a.effectivenessScore)
}

export function getTopScenariosByCategory(
  scenarios: ScenarioWarmupEffectiveness[],
  category: ScenarioWarmupEffectiveness['category'],
  limit = 2
): ScenarioWarmupEffectiveness[] {
  return scenarios
    .filter((item) => item.category === category)
    .slice(0, limit)
}
