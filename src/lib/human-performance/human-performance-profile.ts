import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { SessionContextOverviewItem } from '@/lib/analytics/session-context'
import type { LogDisplayRecord } from '@/lib/analytics/types'

import type { ConsistencyProfile } from './consistency-analytics'
import { buildConsistencyProfile } from './consistency-analytics'
import type { DailyContextEntry } from './daily-context'
import { countFilledContextFields } from './daily-context'
import type { RecoveryProfile } from './recovery-modeling'
import { buildRecoveryProfile } from './recovery-modeling'

export type WarmupTendency = 'minimal' | 'moderate' | 'extended' | 'unknown'
export type FatigueTendency = 'low' | 'moderate' | 'high' | 'unknown'
export type VolatilityLevel = 'stable' | 'moderate' | 'volatile' | 'unknown'

export type HumanPerformanceProfile = {
  consistency: ConsistencyProfile
  recovery: RecoveryProfile
  warmupTendency: WarmupTendency
  fatigueTendency: FatigueTendency
  performanceVolatility: VolatilityLevel
  performanceStabilityScore: number
  contextAdherencePercent: number
  referenceDate: string
}

export type HumanPerformanceProfileInput = {
  logs: LogDisplayRecord[]
  sessionContextOverview: SessionContextOverviewItem[]
  dailyContextEntries?: DailyContextEntry[]
  referenceDate?: string
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function classifyWarmupTendency(
  items: SessionContextOverviewItem[]
): WarmupTendency {
  const warmupValues = items
    .map((item) => item.warmupPercentage)
    .filter((value): value is number => value !== null)
  const avg = average(warmupValues)
  if (avg === null) return 'unknown'
  if (avg <= 25) return 'minimal'
  if (avg <= 50) return 'moderate'
  return 'extended'
}

function classifyFatigueTendency(
  items: SessionContextOverviewItem[]
): FatigueTendency {
  const fatigueValues = items
    .map((item) => item.fatigueRate)
    .filter((value): value is number => value !== null)
  const avg = average(fatigueValues)
  if (avg === null) return 'unknown'
  if (avg < 30) return 'low'
  if (avg < 55) return 'moderate'
  return 'high'
}

function classifyVolatility(
  items: SessionContextOverviewItem[]
): { level: VolatilityLevel; stabilityScore: number } {
  const stdDevs = items
    .map((item) => item.consistencyStdDev)
    .filter((value): value is number => value !== null)
  const avgStdDev = average(stdDevs)
  if (avgStdDev === null) {
    return { level: 'unknown', stabilityScore: 50 }
  }

  if (avgStdDev <= 8) {
    return { level: 'stable', stabilityScore: Math.round(100 - avgStdDev * 3) }
  }
  if (avgStdDev <= 18) {
    return { level: 'moderate', stabilityScore: Math.round(75 - avgStdDev * 2) }
  }
  return { level: 'volatile', stabilityScore: Math.max(10, Math.round(50 - avgStdDev)) }
}

function computeContextAdherence(
  entries: DailyContextEntry[],
  referenceDate: string,
  lookbackDays = 14
): number {
  const start = new Date(`${referenceDate}T00:00:00`)
  start.setDate(start.getDate() - lookbackDays + 1)
  const startIso = start.toISOString().slice(0, 10)

  const recentEntries = entries.filter(
    (entry) => entry.date >= startIso && entry.date <= referenceDate
  )
  const filledDays = recentEntries.filter(
    (entry) => countFilledContextFields(entry) > 0
  ).length

  return Math.round((filledDays / lookbackDays) * 100)
}

export function buildHumanPerformanceProfile(
  input: HumanPerformanceProfileInput
): HumanPerformanceProfile {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const consistency = buildConsistencyProfile({
    logs: input.logs,
    referenceDate,
  })
  const recovery = buildRecoveryProfile({
    logs: input.logs,
    consistency,
    referenceDate,
  })

  const volatility = classifyVolatility(input.sessionContextOverview)

  return {
    consistency,
    recovery,
    warmupTendency: classifyWarmupTendency(input.sessionContextOverview),
    fatigueTendency: classifyFatigueTendency(input.sessionContextOverview),
    performanceVolatility: volatility.level,
    performanceStabilityScore: volatility.stabilityScore,
    contextAdherencePercent: computeContextAdherence(
      input.dailyContextEntries ?? [],
      referenceDate
    ),
    referenceDate,
  }
}

export function formatRecoveryStatus(status: RecoveryProfile['status']): string {
  switch (status) {
    case 'active_training':
      return 'Active training'
    case 'returning_from_break':
      return 'Returning from break'
    case 'rust_risk':
      return 'Rust risk'
    case 'recovery_in_progress':
      return 'Recovery in progress'
    case 'recovered':
      return 'Recovered'
    case 'extended_inactivity':
      return 'Extended inactivity'
    default:
      return status
  }
}
