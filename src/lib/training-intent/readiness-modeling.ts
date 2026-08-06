import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CurrentFormOverviewItem } from '@/lib/analytics/current-form'
import type { SessionContextOverviewItem } from '@/lib/analytics/session-context'
import type { HumanPerformanceProfile } from '@/lib/human-performance/human-performance-profile'

import type { ReadinessConfidence, ReadinessProfile, ReadinessState } from './types'

export type ReadinessModelingInput = {
  sessionContextOverview: SessionContextOverviewItem[]
  currentForm: CurrentFormOverviewItem[]
  humanPerformanceProfile: HumanPerformanceProfile
  referenceDate?: string
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function classifyConfidence(sampleCount: number, spread: number): ReadinessConfidence {
  if (sampleCount >= 5 && spread < 20) return 'high'
  if (sampleCount >= 2) return 'medium'
  return 'low'
}

function scoreFromSignals(input: {
  avgWarmupPct: number | null
  avgFatigueRate: number | null
  nearPeakCount: number
  belowBaselineCount: number
  consistencyScore: number
  recoveryPenalty: number
}): number {
  let score = 55

  if (input.avgWarmupPct !== null) {
    if (input.avgWarmupPct <= 20) score += 20
    else if (input.avgWarmupPct <= 35) score += 10
    else if (input.avgWarmupPct >= 50) score -= 15
  }

  if (input.avgFatigueRate !== null) {
    if (input.avgFatigueRate < 25) score += 10
    else if (input.avgFatigueRate >= 50) score -= 20
    else if (input.avgFatigueRate >= 35) score -= 10
  }

  score += input.nearPeakCount * 8
  score -= input.belowBaselineCount * 10
  score += Math.round(input.consistencyScore * 0.1)
  score -= input.recoveryPenalty

  return Math.max(0, Math.min(100, Math.round(score)))
}

function resolveState(input: {
  score: number
  avgFatigueRate: number | null
  avgWarmupPct: number | null
  nearPeakCount: number
  recoveryStatus: HumanPerformanceProfile['recovery']['status']
  fatigueTendency: HumanPerformanceProfile['fatigueTendency']
}): ReadinessState {
  if (
    (input.avgFatigueRate ?? 0) >= 50 ||
    input.fatigueTendency === 'high'
  ) {
    return 'FATIGUED'
  }

  if (
    input.nearPeakCount >= 2 &&
    (input.avgFatigueRate ?? 0) < 30 &&
    input.score >= 70
  ) {
    return 'PEAK'
  }

  if (
    input.recoveryStatus === 'extended_inactivity' ||
    input.recoveryStatus === 'rust_risk' ||
    (input.avgWarmupPct ?? 0) >= 50 ||
    input.score < 35
  ) {
    return 'COLD'
  }

  if (
    input.recoveryStatus === 'returning_from_break' ||
    input.recoveryStatus === 'recovery_in_progress' ||
    (input.avgWarmupPct !== null && input.avgWarmupPct > 30 && input.score < 60)
  ) {
    return 'WARMING_UP'
  }

  if (input.score >= 55) return 'READY'

  return 'WARMING_UP'
}

/**
 * Coaching-layer readiness — consumes existing analytics without replacing them.
 */
export function buildReadinessProfile(
  input: ReadinessModelingInput
): ReadinessProfile {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)

  const warmupValues = input.sessionContextOverview
    .map((item) => item.warmupPercentage)
    .filter((value): value is number => value !== null)
  const fatigueValues = input.sessionContextOverview
    .map((item) => item.fatigueRate)
    .filter((value): value is number => value !== null)

  const avgWarmupPct = average(warmupValues)
  const avgFatigueRate = average(fatigueValues)

  const nearPeakCount = input.currentForm.filter(
    (item) => item.formStatus === 'NEAR_PEAK'
  ).length
  const belowBaselineCount = input.currentForm.filter(
    (item) => item.formStatus === 'BELOW_BASELINE'
  ).length

  const recoveryPenalty =
    input.humanPerformanceProfile.recovery.status === 'extended_inactivity'
      ? 25
      : input.humanPerformanceProfile.recovery.status === 'rust_risk'
        ? 15
        : input.humanPerformanceProfile.recovery.status === 'returning_from_break'
          ? 8
          : 0

  const score = scoreFromSignals({
    avgWarmupPct,
    avgFatigueRate,
    nearPeakCount,
    belowBaselineCount,
    consistencyScore:
      input.humanPerformanceProfile.consistency.recentConsistencyScore,
    recoveryPenalty,
  })

  const state = resolveState({
    score,
    avgFatigueRate,
    avgWarmupPct,
    nearPeakCount,
    recoveryStatus: input.humanPerformanceProfile.recovery.status,
    fatigueTendency: input.humanPerformanceProfile.fatigueTendency,
  })

  const evidence: string[] = []
  if (avgWarmupPct !== null) {
    evidence.push(`Average warm-up share: ${avgWarmupPct.toFixed(1)}%`)
  }
  if (avgFatigueRate !== null) {
    evidence.push(`Average fatigue rate: ${avgFatigueRate.toFixed(1)}%`)
  }
  evidence.push(`Near-peak categories: ${nearPeakCount}`)
  evidence.push(
    `Recovery status: ${input.humanPerformanceProfile.recovery.status.replace(/_/g, ' ')}`
  )
  evidence.push(
    `Training consistency score: ${input.humanPerformanceProfile.consistency.recentConsistencyScore}`
  )

  const spread = Math.abs((avgWarmupPct ?? 30) - (avgFatigueRate ?? 30))
  const confidence = classifyConfidence(
    input.sessionContextOverview.length,
    spread
  )

  return {
    state,
    score,
    confidence,
    evidence,
    referenceDate,
  }
}

export function formatReadinessState(state: ReadinessState): string {
  switch (state) {
    case 'COLD':
      return 'Cold'
    case 'WARMING_UP':
      return 'Warming up'
    case 'READY':
      return 'Ready'
    case 'PEAK':
      return 'Peak'
    case 'FATIGUED':
      return 'Fatigued'
    default:
      return state
  }
}

export function getPrimaryCategoriesForReadiness(
  currentForm: CurrentFormOverviewItem[]
): ScenarioCategory[] {
  return currentForm
    .filter(
      (item) =>
        item.formStatus === 'NEAR_PEAK' ||
        item.formStatus === 'RECOVERING' ||
        item.trendDirection === 'improving'
    )
    .map((item) => item.category)
    .slice(0, 3)
}
