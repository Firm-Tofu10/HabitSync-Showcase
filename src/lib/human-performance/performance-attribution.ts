import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { CoachingInsight } from '@/lib/analytics/coaching-insights'
import type { SessionContextOverviewItem } from '@/lib/analytics/session-context'

import type { DailyContextEntry } from './daily-context'
import type { HumanPerformanceProfile } from './human-performance-profile'
import type { AttributionConfidence, PerformanceDirection } from './types'
import { getSessionDate } from './training-dates'
import type { LogDisplayRecord } from '@/lib/analytics/types'

export type AttributionFactor = {
  factorId: string
  label: string
  description: string
  confidence: AttributionConfidence
  evidence: string[]
}

export type PerformanceAttribution = {
  attributionId: string
  category: ScenarioCategory | 'global'
  direction: PerformanceDirection
  summary: string
  factors: AttributionFactor[]
  disclaimer: string
  generatedAt: string
}

const DISCLAIMER =
  'These are possible contributing factors based on available signals — not confirmed causes.'

export type PerformanceAttributionInput = {
  insights: CoachingInsight[]
  profile: HumanPerformanceProfile
  sessionContextOverview: SessionContextOverviewItem[]
  dailyContextEntries?: DailyContextEntry[]
  logs?: LogDisplayRecord[]
  referenceDate?: string
}

function isDecliningInsight(insight: CoachingInsight): boolean {
  return (
    insight.insightType === 'DECLINING_SKILL' ||
    insight.insightType === 'CONSISTENCY_DECLINING' ||
    insight.insightType === 'WARMUP_DECLINING' ||
    insight.insightType === 'FATIGUE_INCREASING' ||
    insight.trendDirection === 'declining'
  )
}

function isImprovingInsight(insight: CoachingInsight): boolean {
  return (
    insight.insightType === 'RECOVERING_SKILL' ||
    insight.insightType === 'NEAR_PEAK_SKILL' ||
    insight.insightType === 'CONSISTENCY_IMPROVING' ||
    insight.insightType === 'WARMUP_IMPROVING' ||
    insight.trendDirection === 'improving'
  )
}

function contextOnTrainingDays(
  entries: DailyContextEntry[],
  logs: LogDisplayRecord[]
): DailyContextEntry[] {
  const trainingDates = new Set(logs.map((log) => getSessionDate(log)))
  return entries.filter((entry) => trainingDates.has(entry.date))
}

function buildDecliningFactors(input: {
  profile: HumanPerformanceProfile
  sessionItem: SessionContextOverviewItem | undefined
  trainingContext: DailyContextEntry[]
}): AttributionFactor[] {
  const factors: AttributionFactor[] = []
  const { profile, sessionItem, trainingContext } = input

  if (profile.consistency.trainingDaysThisWeek <= 2) {
    factors.push({
      factorId: 'reduced_consistency',
      label: 'Reduced training frequency',
      description:
        'Training frequency this week is lower than a typical active pattern, which may be associated with performance dips.',
      confidence:
        profile.consistency.trainingDaysThisWeek === 0 ? 'high' : 'medium',
      evidence: [
        `${profile.consistency.trainingDaysThisWeek} training day(s) this week`,
        `Consistency score: ${profile.consistency.recentConsistencyScore}`,
      ],
    })
  }

  if (
    profile.recovery.status === 'returning_from_break' ||
    profile.recovery.status === 'rust_risk' ||
    profile.recovery.status === 'recovery_in_progress'
  ) {
    factors.push({
      factorId: 'recent_break',
      label: 'Recent break in training',
      description:
        'A gap in training may be associated with temporary performance regression while rhythm rebuilds.',
      confidence:
        profile.recovery.status === 'returning_from_break' ? 'high' : 'medium',
      evidence: profile.recovery.evidence,
    })
  }

  const distractedDays = trainingContext.filter(
    (entry) => entry.focusLevel === 'distracted'
  ).length
  if (distractedDays > 0) {
    factors.push({
      factorId: 'distracted_sessions',
      label: 'Distracted session context',
      description:
        'Self-reported distracted focus on training days may be associated with unstable execution.',
      confidence: distractedDays >= 2 ? 'medium' : 'low',
      evidence: [`Distracted focus noted on ${distractedDays} training day(s)`],
    })
  }

  const poorSleepDays = trainingContext.filter(
    (entry) => entry.sleepQuality === 'poor'
  ).length
  if (poorSleepDays > 0) {
    factors.push({
      factorId: 'poor_sleep',
      label: 'Poor sleep quality reported',
      description:
        'Poor sleep on training days may be associated with reduced reaction consistency.',
      confidence: poorSleepDays >= 2 ? 'medium' : 'low',
      evidence: [`Poor sleep noted on ${poorSleepDays} training day(s)`],
    })
  }

  if (sessionItem && (sessionItem.fatigueRate ?? 0) >= 40) {
    factors.push({
      factorId: 'fatigue_pattern',
      label: 'Elevated fatigue pattern',
      description:
        'Session blocks show post-peak decline patterns that may be associated with performance drops.',
      confidence: (sessionItem.fatigueRate ?? 0) >= 55 ? 'high' : 'medium',
      evidence: [`Fatigue rate: ${sessionItem.fatigueRate}%`],
    })
  }

  if (profile.performanceVolatility === 'volatile') {
    factors.push({
      factorId: 'high_volatility',
      label: 'High performance volatility',
      description:
        'Wide score variation across blocks may make declines look sharper than underlying form.',
      confidence: 'medium',
      evidence: [
        `Performance stability score: ${profile.performanceStabilityScore}`,
      ],
    })
  }

  return factors
}

function buildImprovingFactors(input: {
  profile: HumanPerformanceProfile
  sessionItem: SessionContextOverviewItem | undefined
  trainingContext: DailyContextEntry[]
}): AttributionFactor[] {
  const factors: AttributionFactor[] = []
  const { profile, sessionItem, trainingContext } = input

  if (profile.consistency.trainingDaysThisWeek >= 3) {
    factors.push({
      factorId: 'increased_consistency',
      label: 'Increased training consistency',
      description:
        'Higher weekly training frequency may be associated with recent improvement.',
      confidence: profile.consistency.trainingDaysThisWeek >= 4 ? 'high' : 'medium',
      evidence: [
        `${profile.consistency.trainingDaysThisWeek} training day(s) this week`,
        `Streak: ${profile.consistency.currentStreak} day(s)`,
      ],
    })
  }

  if (
    sessionItem &&
    sessionItem.warmupPercentage !== null &&
    sessionItem.warmupPercentage <= 30
  ) {
    factors.push({
      factorId: 'strong_warmup',
      label: 'Strong warm-up profile',
      description:
        'Sessions reach productive performance quickly, which may be associated with efficient practice.',
      confidence: 'medium',
      evidence: [`Warm-up share: ${sessionItem.warmupPercentage}%`],
    })
  }

  const focusedDays = trainingContext.filter(
    (entry) => entry.focusLevel === 'focused'
  ).length
  if (focusedDays > 0) {
    factors.push({
      factorId: 'focused_practice',
      label: 'Focused practice context',
      description:
        'Self-reported focused sessions may be associated with cleaner execution trends.',
      confidence: focusedDays >= 2 ? 'medium' : 'low',
      evidence: [`Focused sessions noted on ${focusedDays} training day(s)`],
    })
  }

  if (profile.recovery.status === 'recovered' || profile.recovery.status === 'active_training') {
    factors.push({
      factorId: 'stable_rhythm',
      label: 'Stable training rhythm',
      description:
        'Regular training cadence may be associated with sustained improvement.',
      confidence: 'medium',
      evidence: profile.recovery.evidence,
    })
  }

  return factors
}

function overallConfidence(factors: AttributionFactor[]): AttributionConfidence {
  if (factors.length === 0) return 'low'
  const scores = factors.map((factor) =>
    factor.confidence === 'high' ? 3 : factor.confidence === 'medium' ? 2 : 1
  )
  const avg = scores.reduce((sum, value) => sum + value, 0) / scores.length
  if (avg >= 2.5) return 'high'
  if (avg >= 1.75) return 'medium'
  return 'low'
}

function buildAttributionForInsight(
  insight: CoachingInsight,
  input: PerformanceAttributionInput,
  sessionItem: SessionContextOverviewItem | undefined,
  trainingContext: DailyContextEntry[],
  generatedAt: string
): PerformanceAttribution | null {
  const declining = isDecliningInsight(insight)
  const improving = isImprovingInsight(insight)
  if (!declining && !improving) return null

  const direction: PerformanceDirection = declining ? 'declined' : 'improved'
  const factors = declining
    ? buildDecliningFactors({
        profile: input.profile,
        sessionItem,
        trainingContext,
      })
    : buildImprovingFactors({
        profile: input.profile,
        sessionItem,
        trainingContext,
      })

  if (factors.length === 0) return null

  const confidence = overallConfidence(factors)

  return {
    attributionId: `attribution:${insight.insightId}`,
    category: insight.category,
    direction,
    summary: `${insight.category} performance appears to have ${direction}. Possible contributing factors (confidence: ${confidence}):`,
    factors,
    disclaimer: DISCLAIMER,
    generatedAt,
  }
}

export function generatePerformanceAttributions(
  input: PerformanceAttributionInput
): PerformanceAttribution[] {
  const generatedAt = input.referenceDate ?? new Date().toISOString()
  const trainingContext = contextOnTrainingDays(
    input.dailyContextEntries ?? [],
    input.logs ?? []
  )

  const attributions: PerformanceAttribution[] = []

  for (const insight of input.insights) {
    const sessionItem = input.sessionContextOverview.find(
      (item) => item.category === insight.category
    )
    const attribution = buildAttributionForInsight(
      insight,
      input,
      sessionItem,
      trainingContext,
      generatedAt
    )
    if (attribution) attributions.push(attribution)
  }

  return attributions
}

export function generateGlobalInfluences(
  profile: HumanPerformanceProfile
): AttributionFactor[] {
  const factors: AttributionFactor[] = []

  factors.push({
    factorId: 'consistency_score',
    label: 'Training consistency',
    description: `Recent consistency score is ${profile.consistency.recentConsistencyScore}/100.`,
    confidence: 'medium',
    evidence: [
      `${profile.consistency.trainingDaysThisWeek} day(s) this week`,
      `Average gap: ${profile.consistency.averageGapDays?.toFixed(1) ?? 'n/a'} days`,
    ],
  })

  factors.push({
    factorId: 'recovery_state',
    label: 'Recovery state',
    description: `Current recovery status: ${profile.recovery.status.replace(/_/g, ' ')}.`,
    confidence: 'medium',
    evidence: profile.recovery.evidence,
  })

  if (profile.fatigueTendency === 'high') {
    factors.push({
      factorId: 'fatigue_tendency',
      label: 'Elevated fatigue tendency',
      description:
        'Blocks frequently show post-peak decline, which may influence day-to-day performance.',
      confidence: 'medium',
      evidence: ['Aggregated fatigue tendency: high'],
    })
  }

  return factors
}
