import { isValidMetricValue } from './compare'
import {
  computeTrendFromSamples,
  sortSessionsChronologically,
  type TrendChangeDisplay,
  type TrendMetricSample,
} from './trend-core'
import type {
  MetricDirection,
  ScenarioTrendGroup,
  SessionRecord,
  TrendDirection,
  TrendSummary,
} from './types'

type ScenarioMetricSample = TrendMetricSample & {
  scenarioId: string
  scenarioName: string
}

function getScenarioMetricGroupKey(
  session: SessionRecord,
  metricId: string
): string | null {
  if (!session.scenarioId || !session.scenarioName) {
    return null
  }

  return `${session.scenarioId}:${metricId}`
}

/** Collect metric samples grouped by scenarioId:metricId. */
function collectScenarioMetricSamples(
  sessions: SessionRecord[]
): Map<string, ScenarioMetricSample[]> {
  const samplesByGroup = new Map<string, ScenarioMetricSample[]>()

  for (const session of sortSessionsChronologically(sessions)) {
    for (const metric of session.metrics) {
      if (!isValidMetricValue(metric.value)) {
        continue
      }

      const groupKey = getScenarioMetricGroupKey(session, metric.metricId)
      if (!groupKey) {
        continue
      }

      const samples = samplesByGroup.get(groupKey) ?? []
      samples.push({
        scenarioId: session.scenarioId!,
        scenarioName: session.scenarioName!,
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

function computeMetricTrend(samples: ScenarioMetricSample[]): TrendSummary {
  const { scenarioId, scenarioName } = samples[0]
  const trend = computeTrendFromSamples(samples)

  return {
    scenarioId,
    scenarioName,
    ...trend,
  }
}

/**
 * Compute scenario-scoped trend summaries from normalized session records.
 * Each series uses grouping key scenarioId:metricId.
 */
export function computeScenarioTrendSummaries(
  sessions: SessionRecord[]
): TrendSummary[] {
  const samplesByGroup = collectScenarioMetricSamples(sessions)

  return Array.from(samplesByGroup.values())
    .map((samples) => computeMetricTrend(samples))
    .sort((a, b) => {
      const scenarioCompare = a.scenarioName.localeCompare(b.scenarioName)
      if (scenarioCompare !== 0) {
        return scenarioCompare
      }

      return a.metricName.localeCompare(b.metricName)
    })
}

/** @deprecated Use computeScenarioTrendSummaries — kept as alias during migration. */
export const computeTrendSummaries = computeScenarioTrendSummaries

/** Group scenario trend rows for collapsible UI sections. */
export function groupScenarioTrendSummaries(
  summaries: TrendSummary[]
): ScenarioTrendGroup[] {
  const groups = new Map<string, ScenarioTrendGroup>()

  for (const summary of summaries) {
    const existing = groups.get(summary.scenarioId)
    if (existing) {
      existing.trends.push(summary)
      existing.sessionSampleCount = Math.max(
        existing.sessionSampleCount,
        summary.sessionSampleCount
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

    groups.set(summary.scenarioId, {
      scenarioId: summary.scenarioId,
      scenarioName: summary.scenarioName,
      sessionSampleCount: summary.sessionSampleCount,
      lastSessionDate: summary.lastSessionDate,
      trends: [summary],
    })
  }

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      trends: [...group.trends].sort((a, b) =>
        a.metricName.localeCompare(b.metricName)
      ),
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

/** Format a numeric trend value for display. */
export function formatTrendNumber(value: number | null, unit: string | null): string {
  if (value === null) {
    return '—'
  }

  const formatted = Number.isInteger(value)
    ? String(value)
    : value.toFixed(2)

  if (unit === '%') {
    return `${formatted}%`
  }

  if (unit) {
    return `${formatted} ${unit}`
  }

  return formatted
}

/** Format absolute and percent change for display. */
export function formatTrendChange(summary: TrendChangeDisplay): string {
  if (summary.absoluteChange === null) {
    return '—'
  }

  const absolutePrefix = summary.absoluteChange > 0 ? '+' : ''
  const absoluteText = `${absolutePrefix}${formatTrendNumber(
    summary.absoluteChange,
    summary.unit
  )}`

  if (summary.percentChange === null) {
    return absoluteText
  }

  const percentPrefix = summary.percentChange > 0 ? '+' : ''
  return `${absoluteText} (${percentPrefix}${summary.percentChange.toFixed(1)}%)`
}

/** Format trend direction for display. */
export function formatTrendDirection(direction: TrendDirection): string {
  switch (direction) {
    case 'improving':
      return 'Improving'
    case 'declining':
      return 'Declining'
    case 'stable':
      return 'Stable'
    case 'insufficient_data':
      return 'Insufficient data'
  }
}

/** CSS color token for a trend direction. */
export function getTrendDirectionColor(direction: TrendDirection): string {
  switch (direction) {
    case 'improving':
      return 'var(--success-border)'
    case 'declining':
      return 'var(--error-foreground)'
    case 'stable':
      return 'var(--muted-foreground)'
    case 'insufficient_data':
      return 'var(--muted-foreground)'
  }
}

export type { MetricDirection, TrendDirection }
