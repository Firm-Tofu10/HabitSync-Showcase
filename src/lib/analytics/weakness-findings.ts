import { resolveCalendarReferenceDate } from '@/lib/logs'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import {
  buildCategoryActivitySummaries,
} from './category-trends'
import type {
  CategoryActivitySummary,
  CategoryTrendSummary,
  TrendDirection,
} from './types'
import {
  buildCategoryHealthSnapshots,
  type CategoryHealthFlag,
  type CategoryHealthOptions,
  type CategoryHealthSnapshot,
} from './weakness-detection'

/** Explicit weakness classification labels. */
export type WeaknessType =
  | 'declining'
  | 'neglected'
  | 'low_volume'
  | 'insufficient_data'
  | 'worsening_form'
  | 'multi_factor'

export type WeaknessSeverity = 'high' | 'medium' | 'low'

export type WeaknessEvidence = {
  label: string
  value: string
}

/**
 * Ranked weakness finding for Overview and future coaching (Phase 3.2).
 * Does not include practice recommendations.
 */
export type WeaknessFinding = {
  category: ScenarioCategory
  score: number
  severity: WeaknessSeverity
  priority: number
  types: WeaknessType[]
  reasons: string[]
  evidence: WeaknessEvidence[]
  lastPlayed: string | null
  daysSinceLastPlayed: number | null
  sessionCount: number
  scenarioCount: number
  /** Feeds Phase 3.2 scenario recommendations within this category. */
  recommendationContext: {
    primaryTrendDirection: TrendDirection
    scoreTrendDirection: TrendDirection | null
  }
}

/** Documented scoring weights for weakness factors. */
export const WEAKNESS_SCORE_WEIGHTS = {
  declining: 50,
  neglected: 30,
  low_volume: 20,
  insufficient_data: 15,
  worsening_form: 25,
} as const

/** Minimum score required to surface a category as a weakness. */
export const WEAKNESS_MINIMUM_SCORE = 15

export type WeaknessDetectionOptions = CategoryHealthOptions & {
  minimumScore?: number
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysSince(date: string, referenceDate: string): number {
  const diffMs =
    parseDate(referenceDate).getTime() - parseDate(date).getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function deriveSeverity(score: number): WeaknessSeverity {
  if (score >= 70) {
    return 'high'
  }

  if (score >= 40) {
    return 'medium'
  }

  return 'low'
}

function resolveWeaknessTypes(factors: {
  declining: boolean
  neglected: boolean
  lowVolume: boolean
  insufficientData: boolean
  worseningForm: boolean
}): WeaknessType[] {
  const types: WeaknessType[] = []

  if (factors.declining) {
    types.push('declining')
  }
  if (factors.neglected) {
    types.push('neglected')
  }
  if (factors.lowVolume) {
    types.push('low_volume')
  }
  if (factors.insufficientData) {
    types.push('insufficient_data')
  }
  if (factors.worseningForm) {
    types.push('worsening_form')
  }

  if (types.length > 1) {
    return ['multi_factor', ...types.filter((type) => type !== 'multi_factor')]
  }

  return types
}

function getScoreTrendDirection(
  summaries: CategoryTrendSummary[],
  category: ScenarioCategory
): TrendDirection | null {
  const scoreTrend = summaries.find(
    (summary) =>
      summary.category === category && summary.metricName === 'Score'
  )

  return scoreTrend?.trendDirection ?? null
}

function buildReasons(factors: {
  declining: boolean
  neglected: boolean
  lowVolume: boolean
  insufficientData: boolean
  worseningForm: boolean
  daysSinceLastPlayed: number | null
}): string[] {
  const reasons: string[] = []

  if (factors.declining) {
    reasons.push('Declining trend')
  }
  if (factors.worseningForm) {
    reasons.push('Worsening current form')
  }
  if (factors.neglected && factors.daysSinceLastPlayed !== null) {
    reasons.push(`Not practiced for ${factors.daysSinceLastPlayed} days`)
  } else if (factors.neglected) {
    reasons.push('No recent practice recorded')
  }
  if (factors.lowVolume) {
    reasons.push('Low session volume')
  }
  if (factors.insufficientData) {
    reasons.push('Insufficient trend data')
  }

  return reasons
}

function buildEvidence(input: {
  snapshot: CategoryHealthSnapshot
  scoreTrendDirection: TrendDirection | null
  daysSinceLastPlayed: number | null
  lowVolumeThreshold: number
}): WeaknessEvidence[] {
  const evidence: WeaknessEvidence[] = [
    {
      label: 'Trend direction',
      value: input.snapshot.primaryTrendDirection,
    },
  ]

  if (input.scoreTrendDirection) {
    evidence.push({
      label: 'Score trend',
      value: input.scoreTrendDirection,
    })
  }

  if (input.snapshot.lastSessionDate) {
    evidence.push({
      label: 'Last session',
      value:
        input.daysSinceLastPlayed !== null
          ? `${input.daysSinceLastPlayed} days ago (${input.snapshot.lastSessionDate})`
          : input.snapshot.lastSessionDate,
    })
  } else {
    evidence.push({
      label: 'Last session',
      value: 'No sessions recorded',
    })
  }

  evidence.push({
    label: 'Sessions in category',
    value: String(input.snapshot.sessionSampleCount),
  })

  if (input.snapshot.sessionSampleCount < input.lowVolumeThreshold) {
    evidence.push({
      label: 'Volume threshold',
      value: `Below ${input.lowVolumeThreshold} sessions`,
    })
  }

  return evidence
}

function computeWeaknessScore(factors: {
  declining: boolean
  neglected: boolean
  lowVolume: boolean
  insufficientData: boolean
  worseningForm: boolean
}): number {
  let score = 0

  if (factors.declining) {
    score += WEAKNESS_SCORE_WEIGHTS.declining
  }
  if (factors.neglected) {
    score += WEAKNESS_SCORE_WEIGHTS.neglected
  }
  if (factors.lowVolume) {
    score += WEAKNESS_SCORE_WEIGHTS.low_volume
  }
  if (factors.insufficientData) {
    score += WEAKNESS_SCORE_WEIGHTS.insufficient_data
  }
  if (factors.worseningForm) {
    score += WEAKNESS_SCORE_WEIGHTS.worsening_form
  }

  return score
}

const WEAKNESS_FLAGS = new Set<CategoryHealthFlag>([
  'declining',
  'neglected',
  'low_volume',
  'insufficient_data',
])

function isWeaknessCandidate(snapshot: CategoryHealthSnapshot): boolean {
  return snapshot.flags.some((flag) => WEAKNESS_FLAGS.has(flag))
}

function evaluateSnapshotWeakness(
  snapshot: CategoryHealthSnapshot,
  categoryTrendSummaries: CategoryTrendSummary[],
  options: WeaknessDetectionOptions
): WeaknessFinding | null {
  if (!isWeaknessCandidate(snapshot)) {
    return null
  }

  const referenceDate =
    resolveCalendarReferenceDate(options.referenceDate)
  const lowVolumeThreshold =
    options.lowVolumeSessionThreshold ?? 6
  const scoreTrendDirection = getScoreTrendDirection(
    categoryTrendSummaries,
    snapshot.category
  )

  const daysSinceLastPlayed = snapshot.lastSessionDate
    ? daysSince(snapshot.lastSessionDate, referenceDate)
    : null

  const declining = snapshot.flags.includes('declining')
  const neglected = snapshot.flags.includes('neglected')
  const lowVolume = snapshot.flags.includes('low_volume')
  const insufficientData = snapshot.flags.includes('insufficient_data')
  const worseningForm =
    scoreTrendDirection === 'declining' && !declining && !insufficientData

  const factors = {
    declining,
    neglected,
    lowVolume,
    insufficientData,
    worseningForm,
  }

  const score = computeWeaknessScore(factors)
  const minimumScore = options.minimumScore ?? WEAKNESS_MINIMUM_SCORE

  if (score < minimumScore) {
    return null
  }

  const types = resolveWeaknessTypes(factors)

  return {
    category: snapshot.category,
    score,
    severity: deriveSeverity(score),
    priority: 0,
    types,
    reasons: buildReasons({
      ...factors,
      daysSinceLastPlayed,
    }),
    evidence: buildEvidence({
      snapshot,
      scoreTrendDirection,
      daysSinceLastPlayed,
      lowVolumeThreshold,
    }),
    lastPlayed: snapshot.lastSessionDate,
    daysSinceLastPlayed,
    sessionCount: snapshot.sessionSampleCount,
    scenarioCount: snapshot.scenarioCount,
    recommendationContext: {
      primaryTrendDirection: snapshot.primaryTrendDirection,
      scoreTrendDirection,
    },
  }
}

/**
 * Detect and rank category-level weaknesses from category trends.
 * Uses category trends (not scenario trends) as the coaching scope.
 */
export function detectCategoryWeaknesses(
  categoryTrendSummaries: CategoryTrendSummary[],
  options: WeaknessDetectionOptions = {}
): WeaknessFinding[] {
  const activitySummaries: CategoryActivitySummary[] =
    buildCategoryActivitySummaries(categoryTrendSummaries)
  const snapshots = buildCategoryHealthSnapshots(activitySummaries, options)

  const findings = snapshots
    .map((snapshot) =>
      evaluateSnapshotWeakness(snapshot, categoryTrendSummaries, options)
    )
    .filter((finding): finding is WeaknessFinding => finding !== null)
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score
      }

      return (b.daysSinceLastPlayed ?? -1) - (a.daysSinceLastPlayed ?? -1)
    })
    .map((finding, index) => ({
      ...finding,
      priority: index + 1,
    }))

  return findings
}

/** Top N weaknesses for compact Overview display. */
export function getTopWeaknesses(
  findings: WeaknessFinding[],
  limit = 3
): WeaknessFinding[] {
  return findings.slice(0, limit)
}

/**
 * Phase 3.2 readiness: map a weakness to candidate scenario scope.
 * Scenario names will be resolved from classification + session history.
 */
export function buildWeaknessRecommendationSeed(finding: WeaknessFinding): {
  category: ScenarioCategory
  priority: number
  score: number
  trendDirection: TrendDirection
} {
  return {
    category: finding.category,
    priority: finding.priority,
    score: finding.score,
    trendDirection: finding.recommendationContext.primaryTrendDirection,
  }
}
