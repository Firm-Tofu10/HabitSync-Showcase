import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { FormStatus, PerformanceRecord } from './current-form'
import type { PracticeRecommendation } from './practice-recommendations'
import type { SessionContextSignal } from './session-context'
import type { TrendDirection } from './types'
import type { WeaknessEvidence, WeaknessFinding, WeaknessSeverity } from './weakness-findings'
import type { CategoryHealthSnapshot } from './weakness-detection'
import type { WeaknessLifecycleRecord } from './weakness-lifecycle'

export type CoachingInsightType =
  | 'DECLINING_SKILL'
  | 'NEGLECTED_SKILL'
  | 'LOW_VOLUME_SKILL'
  | 'RECOVERING_SKILL'
  | 'NEAR_PEAK_SKILL'
  | 'CONSISTENCY_IMPROVING'
  | 'CONSISTENCY_DECLINING'
  | 'WARMUP_IMPROVING'
  | 'WARMUP_DECLINING'
  | 'FATIGUE_INCREASING'
  | 'MULTI_FACTOR_PRIORITY'

export type CoachingInsightPriority = 'high' | 'medium' | 'low'

export type CoachingInsight = {
  insightId: string
  insightType: CoachingInsightType
  category: ScenarioCategory
  priority: CoachingInsightPriority
  severity: WeaknessSeverity
  title: string
  summary: string
  evidence: WeaknessEvidence[]
  recommendationIds: string[]
  weaknessIds: string[]
  formStatus: FormStatus | null
  trendDirection: TrendDirection | null
  score: number
  generatedAt: string
}

export type CoachingInsightGenerationInput = {
  weaknessFindings: WeaknessFinding[]
  recommendations: PracticeRecommendation[]
  categoryPerformanceRecords: PerformanceRecord[]
  categorySessionContextSignals: SessionContextSignal[]
  categoryHealthSnapshots?: CategoryHealthSnapshot[]
  weaknessLifecycle?: WeaknessLifecycleRecord[]
  referenceDate?: string
}

/** Readiness model for Phase 4.2 evaluation framework. */
export type CoachingInsightEvaluationSeed = {
  insightId: string
  category: ScenarioCategory
  score: number
  priority: CoachingInsightPriority
  recommendationCount: number
  weaknessCount: number
  generatedAt: string
}

export const COACHING_SCORE_WEIGHTS = {
  highSeverityWeakness: 50,
  mediumSeverityWeakness: 30,
  lowSeverityWeakness: 15,
  belowBaselineForm: 25,
  neglected: 20,
  fatigueIncreasing: 10,
  warmupImproving: -5,
} as const

const CONSISTENCY_IMPROVING_STDDEV_THRESHOLD = 6
const CONSISTENCY_DECLINING_STDDEV_THRESHOLD = 18
const WARMUP_IMPROVING_THRESHOLD = 25
const WARMUP_DECLINING_THRESHOLD = 50
const FATIGUE_INCREASING_THRESHOLD = 40

function weaknessId(finding: WeaknessFinding): string {
  return `weakness:${finding.category}:${finding.priority}`
}

function recommendationId(recommendation: PracticeRecommendation): string {
  return `recommendation:${recommendation.category}:${recommendation.priority}`
}

function insightPriority(score: number): CoachingInsightPriority {
  if (score >= 80) return 'high'
  if (score >= 45) return 'medium'
  return 'low'
}

function severityFromScore(score: number): WeaknessSeverity {
  if (score >= 70) return 'high'
  if (score >= 40) return 'medium'
  return 'low'
}

function pickPrimaryPerformanceRecord(
  records: PerformanceRecord[]
): PerformanceRecord | null {
  const scoreMetric = records.find((record) => record.metricName === 'Score')
  if (scoreMetric) return scoreMetric
  const accuracyMetric = records.find((record) => record.metricName === 'Accuracy')
  if (accuracyMetric) return accuracyMetric
  return records[0] ?? null
}

function groupPerformanceByCategory(
  records: PerformanceRecord[]
): Map<ScenarioCategory, PerformanceRecord[]> {
  const grouped = new Map<ScenarioCategory, PerformanceRecord[]>()
  for (const record of records) {
    if (record.scopeType !== 'category') continue
    const category = record.scopeId as ScenarioCategory
    const existing = grouped.get(category) ?? []
    existing.push(record)
    grouped.set(category, existing)
  }
  return grouped
}

function addEvidence(target: WeaknessEvidence[], label: string, value: string): void {
  target.push({ label, value })
}

function buildInsight(
  input: {
    type: CoachingInsightType
    category: ScenarioCategory
    score: number
    title: string
    summary: string
    evidence: WeaknessEvidence[]
    recommendationIds: string[]
    weaknessIds: string[]
    formStatus: FormStatus | null
    trendDirection: TrendDirection | null
    generatedAt: string
  }
): CoachingInsight {
  return {
    insightId: `${input.type}:${input.category}`,
    insightType: input.type,
    category: input.category,
    priority: insightPriority(input.score),
    severity: severityFromScore(input.score),
    title: input.title,
    summary: input.summary,
    evidence: input.evidence,
    recommendationIds: input.recommendationIds,
    weaknessIds: input.weaknessIds,
    formStatus: input.formStatus,
    trendDirection: input.trendDirection,
    score: input.score,
    generatedAt: input.generatedAt,
  }
}

export function generateCoachingInsights(
  input: CoachingInsightGenerationInput
): CoachingInsight[] {
  const generatedAt = input.referenceDate ?? new Date().toISOString()
  const weaknessByCategory = new Map(
    input.weaknessFindings.map((finding) => [finding.category, finding])
  )
  const recommendationByCategory = new Map(
    input.recommendations.map((recommendation) => [recommendation.category, recommendation])
  )
  const performanceByCategory = groupPerformanceByCategory(input.categoryPerformanceRecords)
  const sessionByCategory = new Map(
    input.categorySessionContextSignals.map((signal) => [
      signal.scopeId as ScenarioCategory,
      signal,
    ])
  )
  const healthByCategory = new Map(
    (input.categoryHealthSnapshots ?? []).map((snapshot) => [snapshot.category, snapshot])
  )

  const categories = new Set<ScenarioCategory>([
    ...weaknessByCategory.keys(),
    ...recommendationByCategory.keys(),
    ...performanceByCategory.keys(),
    ...sessionByCategory.keys(),
    ...healthByCategory.keys(),
  ])

  const insights: CoachingInsight[] = []

  for (const category of categories) {
    const weakness = weaknessByCategory.get(category)
    const recommendation = recommendationByCategory.get(category)
    const sessionSignal = sessionByCategory.get(category)
    const performance = pickPrimaryPerformanceRecord(
      performanceByCategory.get(category) ?? []
    )
    const health = healthByCategory.get(category)

    const recommendationIds = recommendation ? [recommendationId(recommendation)] : []
    const weaknessIds = weakness ? [weaknessId(weakness)] : []

    const weaknessSeverityScore = weakness
      ? weakness.severity === 'high'
        ? COACHING_SCORE_WEIGHTS.highSeverityWeakness
        : weakness.severity === 'medium'
          ? COACHING_SCORE_WEIGHTS.mediumSeverityWeakness
          : COACHING_SCORE_WEIGHTS.lowSeverityWeakness
      : 0
    const belowBaselineScore =
      performance?.formStatus === 'BELOW_BASELINE'
        ? COACHING_SCORE_WEIGHTS.belowBaselineForm
        : 0
    const neglectedScore = weakness?.types.includes('neglected')
      ? COACHING_SCORE_WEIGHTS.neglected
      : 0
    const fatigueScore =
      (sessionSignal?.fatigueRate ?? 0) >= FATIGUE_INCREASING_THRESHOLD
        ? COACHING_SCORE_WEIGHTS.fatigueIncreasing
        : 0
    const warmupScore =
      (sessionSignal?.averageWarmupPercentage ?? 100) <= WARMUP_IMPROVING_THRESHOLD
        ? COACHING_SCORE_WEIGHTS.warmupImproving
        : 0

    const baseScore =
      weaknessSeverityScore +
      belowBaselineScore +
      neglectedScore +
      fatigueScore +
      warmupScore

    const trendDirection = performance?.trendDirection ?? health?.primaryTrendDirection ?? null
    const formStatus = performance?.formStatus ?? null

    if (weakness?.types.includes('declining')) {
      const evidence: WeaknessEvidence[] = [...(weakness.evidence ?? [])]
      if (performance?.gapVsRecentPercent !== null && performance?.gapVsRecentPercent !== undefined) {
        addEvidence(evidence, 'Current form gap', `${performance.gapVsRecentPercent.toFixed(1)}% vs recent`)
      }
      insights.push(
        buildInsight({
          type: 'DECLINING_SKILL',
          category,
          score: baseScore + 10,
          title: 'Performance Recovery Needed',
          summary:
            'Trend is declining and current form is below recent baseline, so this category should be prioritized.',
          evidence,
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (weakness?.types.includes('neglected')) {
      insights.push(
        buildInsight({
          type: 'NEGLECTED_SKILL',
          category,
          score: baseScore,
          title: 'Practice Recency Gap',
          summary:
            'Recent inactivity is likely reducing sharpness in this category and warrants renewed practice volume.',
          evidence: [...weakness.evidence],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (weakness?.types.includes('low_volume')) {
      insights.push(
        buildInsight({
          type: 'LOW_VOLUME_SKILL',
          category,
          score: baseScore - 5,
          title: 'Low Volume Signal',
          summary:
            'Session count is low, which limits confidence in trend quality and slows reliable improvement.',
          evidence: [...weakness.evidence],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (formStatus === 'RECOVERING') {
      const evidence: WeaknessEvidence[] = []
      if (performance?.gapVsRecentPercent !== null && performance?.gapVsRecentPercent !== undefined) {
        addEvidence(evidence, 'Current form gap', `${performance.gapVsRecentPercent.toFixed(1)}% vs recent`)
      }
      if (trendDirection) {
        addEvidence(evidence, 'Trend direction', trendDirection)
      }
      insights.push(
        buildInsight({
          type: 'RECOVERING_SKILL',
          category,
          score: Math.max(20, baseScore - 10),
          title: 'Recovery In Progress',
          summary:
            'Form is improving but still below recent peak, indicating progress that needs continued reinforcement.',
          evidence,
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (formStatus === 'NEAR_PEAK') {
      const evidence: WeaknessEvidence[] = []
      if (performance?.gapVsRecentPercent !== null && performance?.gapVsRecentPercent !== undefined) {
        addEvidence(evidence, 'Current form gap', `${performance.gapVsRecentPercent.toFixed(1)}% vs recent`)
      }
      insights.push(
        buildInsight({
          type: 'NEAR_PEAK_SKILL',
          category,
          score: Math.max(10, baseScore - 20),
          title: 'Near Recent Peak',
          summary:
            'Current form is close to recent best, so this category can be maintained while higher-risk skills are prioritized.',
          evidence,
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    const stdDev = sessionSignal?.averageStandardDeviation
    if (stdDev !== null && stdDev !== undefined && stdDev <= CONSISTENCY_IMPROVING_STDDEV_THRESHOLD) {
      insights.push(
        buildInsight({
          type: 'CONSISTENCY_IMPROVING',
          category,
          score: Math.max(10, baseScore - 15),
          title: 'Consistency Signal Improving',
          summary:
            'Low variation across blocks suggests repeatable execution and improved control.',
          evidence: [
            {
              label: 'Average standard deviation',
              value: stdDev.toFixed(1),
            },
          ],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (stdDev !== null && stdDev !== undefined && stdDev >= CONSISTENCY_DECLINING_STDDEV_THRESHOLD) {
      insights.push(
        buildInsight({
          type: 'CONSISTENCY_DECLINING',
          category,
          score: baseScore + 5,
          title: 'Consistency Risk',
          summary:
            'High variation across blocks suggests unstable execution that may hide true form trend.',
          evidence: [
            {
              label: 'Average standard deviation',
              value: stdDev.toFixed(1),
            },
          ],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if (
      (sessionSignal?.averageWarmupPercentage ?? 0) <= WARMUP_IMPROVING_THRESHOLD &&
      (sessionSignal?.sampleBlockCount ?? 0) > 0
    ) {
      insights.push(
        buildInsight({
          type: 'WARMUP_IMPROVING',
          category,
          score: Math.max(5, baseScore - 10),
          title: 'Warm-up Efficiency Improving',
          summary:
            'Warm-up share is low, suggesting faster readiness to productive attempts.',
          evidence: [
            {
              label: 'Average warm-up percentage',
              value: `${(sessionSignal?.averageWarmupPercentage ?? 0).toFixed(1)}%`,
            },
          ],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if ((sessionSignal?.averageWarmupPercentage ?? 0) >= WARMUP_DECLINING_THRESHOLD) {
      insights.push(
        buildInsight({
          type: 'WARMUP_DECLINING',
          category,
          score: baseScore + 5,
          title: 'Extended Warm-up Pattern',
          summary:
            'Large warm-up share may indicate delayed readiness and reduced effective training time.',
          evidence: [
            {
              label: 'Average warm-up percentage',
              value: `${(sessionSignal?.averageWarmupPercentage ?? 0).toFixed(1)}%`,
            },
          ],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    if ((sessionSignal?.fatigueRate ?? 0) >= FATIGUE_INCREASING_THRESHOLD) {
      insights.push(
        buildInsight({
          type: 'FATIGUE_INCREASING',
          category,
          score: baseScore + COACHING_SCORE_WEIGHTS.fatigueIncreasing,
          title: 'Fatigue After Peak Increasing',
          summary:
            'A high fraction of blocks decline after peak attempts, suggesting fatigue or pacing issues.',
          evidence: [
            {
              label: 'Fatigue rate',
              value: `${(sessionSignal?.fatigueRate ?? 0).toFixed(1)}%`,
            },
            {
              label: 'Post-peak decline',
              value:
                sessionSignal?.averagePostPeakDeclinePercent !== null &&
                sessionSignal?.averagePostPeakDeclinePercent !== undefined
                  ? `${sessionSignal.averagePostPeakDeclinePercent.toFixed(1)}%`
                  : '—',
            },
          ],
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }

    const triggerCount =
      (weakness ? 1 : 0) +
      (formStatus === 'BELOW_BASELINE' || formStatus === 'RECOVERING' ? 1 : 0) +
      ((sessionSignal?.fatigueRate ?? 0) >= FATIGUE_INCREASING_THRESHOLD ? 1 : 0) +
      ((sessionSignal?.averageWarmupPercentage ?? 0) >= WARMUP_DECLINING_THRESHOLD ? 1 : 0)
    if (triggerCount >= 3 || weakness?.types.includes('multi_factor')) {
      const evidence: WeaknessEvidence[] = []
      if (weakness) {
        addEvidence(evidence, 'Weakness severity', weakness.severity)
      }
      if (formStatus) {
        addEvidence(evidence, 'Form status', formStatus)
      }
      if (sessionSignal?.fatigueRate !== null && sessionSignal?.fatigueRate !== undefined) {
        addEvidence(evidence, 'Fatigue rate', `${sessionSignal.fatigueRate.toFixed(1)}%`)
      }
      insights.push(
        buildInsight({
          type: 'MULTI_FACTOR_PRIORITY',
          category,
          score: baseScore + 20,
          title: 'Multi-factor Priority',
          summary:
            'Multiple risk signals align in this category, so it should receive highest near-term attention.',
          evidence,
          recommendationIds,
          weaknessIds,
          formStatus,
          trendDirection,
          generatedAt,
        })
      )
    }
  }

  for (const lifecycle of input.weaknessLifecycle ?? []) {
    if (lifecycle.state === 'resolved') {
      insights.push(
        buildInsight({
          type: 'RECOVERING_SKILL',
          category: lifecycle.category,
          score: 85,
          title: 'Weakness Resolved',
          summary:
            'Recent practice stabilized this category and the prior weakness no longer appears active.',
          evidence: lifecycle.evidence.map((value, index) => ({
            label: index === 0 ? 'Resolution signal' : `Evidence ${index + 1}`,
            value,
          })),
          recommendationIds: [],
          weaknessIds: [],
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
          generatedAt,
        })
      )
    }

    if (lifecycle.state === 'improving') {
      insights.push(
        buildInsight({
          type: 'RECOVERING_SKILL',
          category: lifecycle.category,
          score: 65,
          title: 'Weakness Improving',
          summary:
            'This category remains on the watch list, but recent sessions show measurable improvement.',
          evidence: lifecycle.evidence.map((value, index) => ({
            label: index === 0 ? 'Improvement signal' : `Evidence ${index + 1}`,
            value,
          })),
          recommendationIds: [],
          weaknessIds: [],
          formStatus: 'RECOVERING',
          trendDirection: 'improving',
          generatedAt,
        })
      )
    }
  }

  return insights
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      return a.category.localeCompare(b.category)
    })
    .map((insight, index) => ({
      ...insight,
      insightId: `${insight.insightType}:${insight.category}:${index + 1}`,
    }))
}

export function buildCoachingInsightEvaluationSeeds(
  insights: CoachingInsight[]
): CoachingInsightEvaluationSeed[] {
  return insights.map((insight) => ({
    insightId: insight.insightId,
    category: insight.category,
    score: insight.score,
    priority: insight.priority,
    recommendationCount: insight.recommendationIds.length,
    weaknessCount: insight.weaknessIds.length,
    generatedAt: insight.generatedAt,
  }))
}
