import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { computePerformanceGapPercent } from './current-form'
import type { CoachingInsight, CoachingInsightType } from './coaching-insights'
import type { PracticeRecommendation } from './practice-recommendations'
import type { CategoryTrendSummary, LogDisplayRecord } from './types'
import type { WeaknessFinding } from './weakness-findings'
import type { WeaknessLifecycleRecord } from './weakness-lifecycle'
import type { StabilizedTrendMetadata } from './trend-stabilization'
import type { PracticeGraceStatus } from './practice-grace'

export type EvaluationOutcomeType =
  | 'follow_through'
  | 'weakness_resolution'
  | 'current_form_change'
  | 'insight_accuracy'

export type EvaluationResult = {
  evaluationId: string
  category: ScenarioCategory
  evaluationDate: string
  insightId: string | null
  recommendationId: string | null
  outcomeType: EvaluationOutcomeType
  baselineValue: number | null
  currentValue: number | null
  improvementPercent: number | null
  success: boolean
}

export type FollowThroughCredit = 'full' | 'partial' | 'none'

export type RecommendationFollowThrough = {
  category: ScenarioCategory
  recommendedAt: string
  firstFollowThroughAt: string | null
  followThroughDetected: boolean
  followThroughCredit: FollowThroughCredit
}

export type WeaknessResolution = {
  category: ScenarioCategory
  weaknessDetectedAt: string
  weaknessResolvedAt: string | null
  resolutionDurationDays: number | null
  resolved: boolean
  lifecycleState?: 'active' | 'improving' | 'resolved'
}

export type RecommendationOutcome = {
  recommendationId: string
  category: ScenarioCategory
  followThrough: RecommendationFollowThrough
  currentFormImprovementPercent: number | null
  success: boolean
}

export type InsightOutcome = {
  insightId: string
  insightType: CoachingInsightType
  category: ScenarioCategory
  improvementPercent: number | null
  successful: boolean
}

export type CategoryImprovementCredit = {
  category: ScenarioCategory
  improvementPercent: number | null
  credited: boolean
}

export type CoachingEffectiveness = {
  score: number
  followThroughRate: number
  weaknessResolutionRate: number
  averageImprovementPercent: number
  formula: string
  partialFollowThroughRate?: number
  categoryImprovementAverage?: number
}

export type InsightAccuracySnapshot = {
  insightType: CoachingInsightType
  sampleCount: number
  successRate: number
  averageImprovementPercent: number
}

export type EvaluationDashboard = {
  version: 1 | 2
  generatedAt: string
  results: EvaluationResult[]
  recommendationOutcomes: RecommendationOutcome[]
  weaknessResolutions: WeaknessResolution[]
  insightOutcomes: InsightOutcome[]
  insightAccuracySnapshots: InsightAccuracySnapshot[]
  coachingEffectiveness: CoachingEffectiveness
  recommendationsFollowed: number
  recommendationsTotal: number
  partialRecommendationsFollowed: number
  weaknessesResolved: number
  weaknessesTotal: number
  averageImprovementPercent: number
  weaknessLifecycleRecords: WeaknessLifecycleRecord[]
  categoryImprovementCredits: CategoryImprovementCredit[]
}

export type EvaluationInput = {
  logs: LogDisplayRecord[]
  recommendations: PracticeRecommendation[]
  weaknesses: WeaknessFinding[]
  coachingInsights: CoachingInsight[]
  categoryTrendSummaries: CategoryTrendSummary[]
  referenceDate?: string
  coachingTrendSummaries?: CategoryTrendSummary[]
  weaknessLifecycle?: WeaknessLifecycleRecord[]
  stabilizedMetadata?: StabilizedTrendMetadata[]
  graceStatuses?: PracticeGraceStatus[]
}

const FOLLOW_THROUGH_LOOKBACK_DAYS = 14

function dateOnly(value: string): string {
  return value.slice(0, 10)
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysBetween(start: string, end: string): number {
  const diff = parseDate(end).getTime() - parseDate(start).getTime()
  return Math.floor(diff / (1000 * 60 * 60 * 24))
}

function subtractDays(date: string, days: number): string {
  const d = parseDate(date)
  d.setDate(d.getDate() - days)
  return d.toISOString().slice(0, 10)
}

function average(values: Array<number | null>): number {
  const valid = values.filter((value): value is number => value !== null)
  if (valid.length === 0) return 0
  return valid.reduce((sum, value) => sum + value, 0) / valid.length
}

function recommendationId(recommendation: PracticeRecommendation): string {
  return `recommendation:${recommendation.category}:${recommendation.priority}`
}

function categoryLogs(logs: LogDisplayRecord[], category: ScenarioCategory): LogDisplayRecord[] {
  return logs.filter((log) => {
    if (!log.scenarioId || !log.scenarioName) return false
    return (
      resolveScenarioClassification({
        scenarioId: log.scenarioId,
        scenarioName: log.scenarioName,
      }).category === category
    )
  })
}

function detectRecommendationFollowThrough(
  recommendation: PracticeRecommendation,
  logs: LogDisplayRecord[],
  evaluationDate: string,
  improvementPercent: number | null
): RecommendationFollowThrough {
  const lookbackStart = subtractDays(evaluationDate, FOLLOW_THROUGH_LOOKBACK_DAYS)
  const candidateLogs = categoryLogs(logs, recommendation.category)
    .map((log) => log.date)
    .filter((logDate) => logDate >= lookbackStart && logDate <= evaluationDate)
    .sort((a, b) => a.localeCompare(b))

  const followThroughDetected = candidateLogs.length > 0
  let followThroughCredit: FollowThroughCredit = 'none'
  if (followThroughDetected) {
    followThroughCredit =
      (improvementPercent ?? 0) >= 0 ? 'full' : 'partial'
  }

  return {
    category: recommendation.category,
    recommendedAt: lookbackStart,
    firstFollowThroughAt: candidateLogs[0] ?? null,
    followThroughDetected,
    followThroughCredit,
  }
}

function measureCurrentFormImprovement(
  category: ScenarioCategory,
  categoryTrendSummaries: CategoryTrendSummary[]
): number | null {
  const scoreTrend = categoryTrendSummaries.find(
    (summary) => summary.category === category && summary.metricName === 'Score'
  )
  const fallbackTrend = categoryTrendSummaries.find(
    (summary) => summary.category === category
  )
  const trend = scoreTrend ?? fallbackTrend
  if (!trend || trend.previousFiveAverage === null || trend.lastFiveAverage === null) {
    return null
  }
  return computePerformanceGapPercent(
    trend.lastFiveAverage,
    trend.previousFiveAverage,
    trend.direction
  )
}

function detectWeaknessResolution(
  weakness: WeaknessFinding,
  categoryTrendSummaries: CategoryTrendSummary[],
  evaluationDate: string,
  lifecycleRecord?: WeaknessLifecycleRecord
): WeaknessResolution {
  const trend = categoryTrendSummaries.find(
    (summary) => summary.category === weakness.category && summary.metricName === 'Score'
  ) ?? categoryTrendSummaries.find((summary) => summary.category === weakness.category)

  const resolvedByTrend =
    trend?.trendDirection === 'stable' || trend?.trendDirection === 'improving'
  const resolvedByLifecycle = lifecycleRecord?.state === 'resolved'
  const resolved = resolvedByLifecycle || resolvedByTrend
  const weaknessDetectedAt = weakness.lastPlayed ?? subtractDays(evaluationDate, 30)
  const weaknessResolvedAt = resolved ? evaluationDate : null

  return {
    category: weakness.category,
    weaknessDetectedAt,
    weaknessResolvedAt,
    resolutionDurationDays:
      weaknessResolvedAt ? daysBetween(weaknessDetectedAt, weaknessResolvedAt) : null,
    resolved,
    lifecycleState: lifecycleRecord?.state,
  }
}

function buildLifecycleWeaknessResolutions(
  lifecycleRecords: WeaknessLifecycleRecord[],
  evaluationDate: string
): WeaknessResolution[] {
  return lifecycleRecords
    .filter((record) => record.state === 'resolved')
    .map((record) => ({
      category: record.category,
      weaknessDetectedAt: record.stateSince ?? subtractDays(evaluationDate, 30),
      weaknessResolvedAt: record.resolvedAt ?? evaluationDate,
      resolutionDurationDays:
        record.stateSince && record.resolvedAt
          ? daysBetween(record.stateSince, record.resolvedAt)
          : null,
      resolved: true,
      lifecycleState: 'resolved' as const,
    }))
}

function buildCategoryImprovementCredits(
  categories: ScenarioCategory[],
  coachingTrendSummaries: CategoryTrendSummary[] | undefined,
  fallbackTrendSummaries: CategoryTrendSummary[]
): CategoryImprovementCredit[] {
  const trendSource = coachingTrendSummaries ?? fallbackTrendSummaries

  return categories.map((category) => {
    const improvementPercent = measureCurrentFormImprovement(category, trendSource)
    return {
      category,
      improvementPercent,
      credited: (improvementPercent ?? 0) > 0,
    }
  })
}

function computeCoachingEffectiveness(input: {
  recommendationOutcomes: RecommendationOutcome[]
  weaknessResolutions: WeaknessResolution[]
  improvements: Array<number | null>
  categoryImprovementCredits: CategoryImprovementCredit[]
  version: 1 | 2
}): CoachingEffectiveness {
  const fullFollowCount = input.recommendationOutcomes.filter(
    (outcome) => outcome.followThrough.followThroughCredit === 'full'
  ).length
  const partialFollowCount = input.recommendationOutcomes.filter(
    (outcome) => outcome.followThrough.followThroughCredit === 'partial'
  ).length
  const followDenominator = input.recommendationOutcomes.length
  const weightedFollow =
    followDenominator === 0
      ? 0
      : ((fullFollowCount + partialFollowCount * 0.5) / followDenominator) * 100
  const followThroughRate =
    followDenominator === 0
      ? 0
      : (fullFollowCount / followDenominator) * 100
  const partialFollowThroughRate =
    followDenominator === 0 ? 0 : (partialFollowCount / followDenominator) * 100

  const weaknessResolutionRate =
    input.weaknessResolutions.length === 0
      ? 0
      : (input.weaknessResolutions.filter((resolution) => resolution.resolved).length /
          input.weaknessResolutions.length) *
        100

  const recommendationImprovements = average(input.improvements)
  const categoryImprovementAverage = average(
    input.categoryImprovementCredits.map((credit) => credit.improvementPercent)
  )
  const averageImprovementPercent =
    input.version === 2
      ? average([recommendationImprovements, categoryImprovementAverage])
      : recommendationImprovements

  const followThroughComponent = (weightedFollow / 100) * 40
  const resolutionComponent = (weaknessResolutionRate / 100) * 35
  const normalizedImprovement = Math.max(0, Math.min(1, (averageImprovementPercent + 10) / 20))
  const improvementComponent = normalizedImprovement * 25

  return {
    score: Math.round(followThroughComponent + resolutionComponent + improvementComponent),
    followThroughRate,
    weaknessResolutionRate,
    averageImprovementPercent,
    partialFollowThroughRate,
    categoryImprovementAverage,
    formula:
      input.version === 2
        ? 'v2: score = weightedFollow*0.40 + resolutionRate*0.35 + normalizedImprovement*0.25'
        : 'score = followThroughRate*0.40 + weaknessResolutionRate*0.35 + normalizedImprovement*0.25',
  }
}

function buildInsightAccuracySnapshots(
  insightOutcomes: InsightOutcome[]
): InsightAccuracySnapshot[] {
  const grouped = new Map<CoachingInsightType, InsightOutcome[]>()
  for (const outcome of insightOutcomes) {
    const existing = grouped.get(outcome.insightType) ?? []
    existing.push(outcome)
    grouped.set(outcome.insightType, existing)
  }

  return Array.from(grouped.entries())
    .map(([insightType, outcomes]) => ({
      insightType,
      sampleCount: outcomes.length,
      successRate:
        outcomes.length === 0
          ? 0
          : (outcomes.filter((outcome) => outcome.successful).length / outcomes.length) * 100,
      averageImprovementPercent: average(
        outcomes.map((outcome) => outcome.improvementPercent)
      ),
    }))
    .sort((a, b) => b.sampleCount - a.sampleCount)
}

export function evaluateCoaching(input: EvaluationInput): EvaluationDashboard {
  const evaluationDate = resolveCalendarReferenceDate(input.referenceDate)
  const version: 1 | 2 =
    input.weaknessLifecycle || input.coachingTrendSummaries ? 2 : 1
  const trendSummariesForResolution =
    input.coachingTrendSummaries ?? input.categoryTrendSummaries
  const lifecycleByCategory = new Map(
    (input.weaknessLifecycle ?? []).map((record) => [record.category, record])
  )

  const recommendationOutcomes = input.recommendations.map((recommendation) => {
    const currentFormImprovementPercent = measureCurrentFormImprovement(
      recommendation.category,
      trendSummariesForResolution
    )
    const followThrough = detectRecommendationFollowThrough(
      recommendation,
      input.logs,
      evaluationDate,
      currentFormImprovementPercent
    )
    return {
      recommendationId: recommendationId(recommendation),
      category: recommendation.category,
      followThrough,
      currentFormImprovementPercent,
      success:
        followThrough.followThroughCredit === 'full' ||
        (version === 2 && followThrough.followThroughCredit === 'partial'),
    } satisfies RecommendationOutcome
  })

  const activeWeaknessResolutions = input.weaknesses.map((weakness) =>
    detectWeaknessResolution(
      weakness,
      trendSummariesForResolution,
      evaluationDate,
      lifecycleByCategory.get(weakness.category)
    )
  )
  const lifecycleResolutions =
    version === 2
      ? buildLifecycleWeaknessResolutions(input.weaknessLifecycle ?? [], evaluationDate)
      : []
  const weaknessResolutions = [...activeWeaknessResolutions, ...lifecycleResolutions]

  const trackedCategories: ScenarioCategory[] = [
    'clicking',
    'tracking',
    'switching',
    'movement',
    'mixed',
    'unknown',
  ]
  const categoryImprovementCredits = buildCategoryImprovementCredits(
    trackedCategories,
    input.coachingTrendSummaries,
    input.categoryTrendSummaries
  )

  const improvementByCategory = new Map<ScenarioCategory, number | null>()
  for (const recommendationOutcome of recommendationOutcomes) {
    improvementByCategory.set(
      recommendationOutcome.category,
      recommendationOutcome.currentFormImprovementPercent
    )
  }

  const insightOutcomes = input.coachingInsights.map((insight) => {
    const improvementPercent =
      improvementByCategory.get(insight.category) ??
      measureCurrentFormImprovement(insight.category, input.categoryTrendSummaries)
    return {
      insightId: insight.insightId,
      insightType: insight.insightType,
      category: insight.category,
      improvementPercent,
      successful: (improvementPercent ?? 0) >= 0,
    } satisfies InsightOutcome
  })

  const results: EvaluationResult[] = []
  for (const outcome of recommendationOutcomes) {
    results.push({
      evaluationId: `follow:${outcome.recommendationId}`,
      category: outcome.category,
      evaluationDate,
      insightId: null,
      recommendationId: outcome.recommendationId,
      outcomeType: 'follow_through',
      baselineValue: null,
      currentValue: outcome.followThrough.followThroughDetected ? 1 : 0,
      improvementPercent: null,
      success: outcome.followThrough.followThroughDetected,
    })
    results.push({
      evaluationId: `form:${outcome.recommendationId}`,
      category: outcome.category,
      evaluationDate,
      insightId: null,
      recommendationId: outcome.recommendationId,
      outcomeType: 'current_form_change',
      baselineValue: 0,
      currentValue: outcome.currentFormImprovementPercent,
      improvementPercent: outcome.currentFormImprovementPercent,
      success: (outcome.currentFormImprovementPercent ?? 0) >= 0,
    })
  }
  for (const resolution of weaknessResolutions) {
    results.push({
      evaluationId: `weakness:${resolution.category}`,
      category: resolution.category,
      evaluationDate,
      insightId: null,
      recommendationId: null,
      outcomeType: 'weakness_resolution',
      baselineValue: 1,
      currentValue: resolution.resolved ? 0 : 1,
      improvementPercent: null,
      success: resolution.resolved,
    })
  }
  for (const outcome of insightOutcomes) {
    results.push({
      evaluationId: `insight:${outcome.insightId}`,
      category: outcome.category,
      evaluationDate,
      insightId: outcome.insightId,
      recommendationId: null,
      outcomeType: 'insight_accuracy',
      baselineValue: 0,
      currentValue: outcome.improvementPercent,
      improvementPercent: outcome.improvementPercent,
      success: outcome.successful,
    })
  }

  const coachingEffectiveness = computeCoachingEffectiveness({
    recommendationOutcomes,
    weaknessResolutions,
    improvements: recommendationOutcomes.map(
      (outcome) => outcome.currentFormImprovementPercent
    ),
    categoryImprovementCredits,
    version,
  })

  const partialRecommendationsFollowed = recommendationOutcomes.filter(
    (outcome) => outcome.followThrough.followThroughCredit === 'partial'
  ).length

  return {
    version,
    generatedAt: evaluationDate,
    results,
    recommendationOutcomes,
    weaknessResolutions,
    insightOutcomes,
    insightAccuracySnapshots: buildInsightAccuracySnapshots(insightOutcomes),
    coachingEffectiveness,
    recommendationsFollowed: recommendationOutcomes.filter(
      (outcome) => outcome.followThrough.followThroughCredit === 'full'
    ).length,
    recommendationsTotal: recommendationOutcomes.length,
    partialRecommendationsFollowed,
    weaknessesResolved: weaknessResolutions.filter((resolution) => resolution.resolved)
      .length,
    weaknessesTotal: weaknessResolutions.length,
    averageImprovementPercent: coachingEffectiveness.averageImprovementPercent,
    weaknessLifecycleRecords: input.weaknessLifecycle ?? [],
    categoryImprovementCredits,
  }
}
