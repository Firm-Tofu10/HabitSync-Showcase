import type { SessionContextSignal } from './types'

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function summarizeSessionContext(
  signals: SessionContextSignal[] | undefined
): {
  avgWarmupPct: number | null
  avgFatigueRate: number | null
  sampleCount: number
} {
  const items = signals ?? []
  const warmupValues = items
    .map((item) => item.warmupPercent)
    .filter((value): value is number => value !== null)
  const fatigueValues = items
    .map((item) => item.fatigueRate)
    .filter((value): value is number => value !== null)

  return {
    avgWarmupPct: average(warmupValues),
    avgFatigueRate: average(fatigueValues),
    sampleCount: items.reduce((sum, item) => sum + item.sessionSampleCount, 0),
  }
}
