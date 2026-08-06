import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import { isValidMetricValue } from './compare'
import {
  computeTrendFromSamples,
  sortSessionsChronologically,
  type TrendMetricSample,
} from './trend-core'
import type {
  CategoryActivitySummary,
  CategoryTrendGroup,
  CategoryTrendSummary,
  SessionRecord,
  TrendDirection,
} from './types'

type CategoryMetricSample = TrendMetricSample & {
  category: ScenarioCategory
  scenarioId: string
}

function getCategoryMetricGroupKey(
  category: ScenarioCategory,
  metricId: string
): string {
  return `${category}:${metricId}`
}

/**
 * Collect metric samples grouped by category:metricId.
 * Each session contributes to exactly one category bucket based on classification.
 */
function collectCategoryMetricSamples(
  sessions: SessionRecord[]
): Map<string, CategoryMetricSample[]> {
  const samplesByGroup = new Map<string, CategoryMetricSample[]>()

  for (const session of sortSessionsChronologically(sessions)) {
    if (!session.scenarioId || !session.scenarioName) {
      continue
    }

    const { category } = resolveScenarioClassification({
      scenarioId: session.scenarioId,
      scenarioName: session.scenarioName,
    })

    for (const metric of session.metrics) {
      if (!isValidMetricValue(metric.value)) {
        continue
      }

      const groupKey = getCategoryMetricGroupKey(category, metric.metricId)
      const samples = samplesByGroup.get(groupKey) ?? []
      samples.push({
        category,
        scenarioId: session.scenarioId,
        metricId: metric.metricId,
        metricName: metric.metricName,
        unit: metric.unit,
        direction: metric.direction,
        value: metric.value,
        date: session.date,
        logId: session.logId,
      })
      samplesByGroup.set(groupKey, samples)
    }
  }

  return samplesByGroup
}

function countUniqueScenarios(samples: CategoryMetricSample[]): number {
  return new Set(samples.map((sample) => sample.scenarioId)).size
}

function computeCategoryMetricTrend(
  samples: CategoryMetricSample[]
): CategoryTrendSummary {
  const category = samples[0].category
  const trend = computeTrendFromSamples(samples)

  return {
    category,
    ...trend,
    scenarioCount: countUniqueScenarios(samples),
  }
}

const CATEGORY_SORT_ORDER: ScenarioCategory[] = [
  'tracking',
  'clicking',
  'switching',
  'movement',
  'mixed',
  'unknown',
]

function compareCategoryNames(a: ScenarioCategory, b: ScenarioCategory): number {
  return CATEGORY_SORT_ORDER.indexOf(a) - CATEGORY_SORT_ORDER.indexOf(b)
}

/**
 * Compute category-scoped trend summaries from normalized session records.
 * Each series uses grouping key category:metricId.
 */
export function computeCategoryTrendSummaries(
  sessions: SessionRecord[]
): CategoryTrendSummary[] {
  const samplesByGroup = collectCategoryMetricSamples(sessions)

  return Array.from(samplesByGroup.values())
    .map((samples) => computeCategoryMetricTrend(samples))
    .sort((a, b) => {
      const categoryCompare = compareCategoryNames(a.category, b.category)
      if (categoryCompare !== 0) {
        return categoryCompare
      }

      return a.metricName.localeCompare(b.metricName)
    })
}

/** Derive primary trend status for a category from its metric trend rows. */
export function deriveCategoryTrendStatus(
  trends: CategoryTrendSummary[]
): TrendDirection {
  const scoreTrend = trends.find((trend) => trend.metricName === 'Score')
  if (scoreTrend && scoreTrend.trendDirection !== 'insufficient_data') {
    return scoreTrend.trendDirection
  }

  const withData = trends.find(
    (trend) => trend.trendDirection !== 'insufficient_data'
  )
  return withData?.trendDirection ?? 'insufficient_data'
}

/** Group category trend rows for collapsible UI sections. */
export function groupCategoryTrendSummaries(
  summaries: CategoryTrendSummary[]
): CategoryTrendGroup[] {
  const groups = new Map<ScenarioCategory, CategoryTrendGroup>()

  for (const summary of summaries) {
    const existing = groups.get(summary.category)
    if (existing) {
      existing.trends.push(summary)
      existing.sessionSampleCount = Math.max(
        existing.sessionSampleCount,
        summary.sessionSampleCount
      )
      existing.scenarioCount = Math.max(
        existing.scenarioCount,
        summary.scenarioCount
      )
      if (
        summary.lastSessionDate &&
        (!existing.lastSessionDate ||
          summary.lastSessionDate > existing.lastSessionDate)
      ) {
        existing.lastSessionDate = summary.lastSessionDate
      }
      continue
    }

    groups.set(summary.category, {
      category: summary.category,
      scenarioCount: summary.scenarioCount,
      sessionSampleCount: summary.sessionSampleCount,
      lastSessionDate: summary.lastSessionDate,
      trendStatus: 'insufficient_data',
      trends: [summary],
    })
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      trends: [...group.trends].sort((a, b) =>
        a.metricName.localeCompare(b.metricName)
      ),
      trendStatus: deriveCategoryTrendStatus(group.trends),
    }))
    .sort((a, b) => {
      const dateCompare = (b.lastSessionDate ?? '').localeCompare(
        a.lastSessionDate ?? ''
      )
      if (dateCompare !== 0) {
        return dateCompare
      }

      return b.sessionSampleCount - a.sessionSampleCount
    })
}

/** Build compact activity summaries for category cards. */
export function buildCategoryActivitySummaries(
  summaries: CategoryTrendSummary[]
): CategoryActivitySummary[] {
  return groupCategoryTrendSummaries(summaries).map((group) => ({
    category: group.category,
    scenarioCount: group.scenarioCount,
    sessionSampleCount: group.sessionSampleCount,
    lastSessionDate: group.lastSessionDate,
    trendStatus: group.trendStatus,
  }))
}

/** Count sessions per category from raw session records. */
export function countCategorySessions(
  sessions: SessionRecord[]
): Map<ScenarioCategory, number> {
  const counts = new Map<ScenarioCategory, number>()

  for (const session of sessions) {
    if (!session.scenarioId || !session.scenarioName) {
      continue
    }

    const { category } = resolveScenarioClassification({
      scenarioId: session.scenarioId,
      scenarioName: session.scenarioName,
    })

    counts.set(category, (counts.get(category) ?? 0) + 1)
  }

  return counts
}
