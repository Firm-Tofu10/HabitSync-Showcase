import { isDisplayableScenarioCategory } from '@/lib/analytics/classification'
import type { CurrentFormOverviewItem } from '@/lib/analytics/current-form'
import type { SessionRecord } from '@/lib/analytics/types'
import {
  buildPerformanceSnapshot,
  type PerformanceSnapshot,
  type VisualizationModel,
} from '@/lib/visualization'

/**
 * Overview-only presentation overlay for an existing visualization model.
 * Does not recalculate series data — only retitles/rephrases for narrative fit.
 */
export function withOverviewPresentation<T extends VisualizationModel>(
  model: T | undefined,
  copy: { title?: string; question?: string; description?: string }
): T | undefined {
  if (!model) {
    return undefined
  }
  return {
    ...model,
    ...(copy.title !== undefined ? { title: copy.title } : null),
    ...(copy.question !== undefined ? { question: copy.question } : null),
    ...(copy.description !== undefined ? { description: copy.description } : null),
  }
}

const PREFERRED_METRICS = ['Accuracy', 'Score', 'Reaction Time', 'Kills']

/** Choose a sensible primary metric for the performance timeline. */
export function pickPrimaryMetricName(sessions: SessionRecord[]): string | undefined {
  const counts = new Map<string, number>()
  for (const session of sessions) {
    for (const metric of session.metrics) {
      counts.set(metric.metricName, (counts.get(metric.metricName) ?? 0) + 1)
    }
  }
  if (counts.size === 0) {
    return undefined
  }
  for (const preferred of PREFERRED_METRICS) {
    if (counts.has(preferred)) {
      return preferred
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
}

/** Find the first recorded metric name matching a pattern (e.g. /accuracy/i). */
export function findMetricName(
  sessions: SessionRecord[],
  pattern: RegExp
): string | undefined {
  const seen = new Set<string>()
  for (const session of sessions) {
    for (const metric of session.metrics) {
      seen.add(metric.metricName)
    }
  }
  for (const name of seen) {
    if (pattern.test(name)) {
      return name
    }
  }
  return undefined
}

/**
 * Build a compact "current health" performance snapshot from current-form
 * overview items. This only counts/averages values analytics already produced
 * (trend direction, percent of recent peak) — no new calculation.
 */
export function buildCurrentHealthSnapshot(
  items: CurrentFormOverviewItem[],
  options: { id: string; title: string; question: string; archetypeId?: string }
): PerformanceSnapshot {
  const visible = items.filter((item) => isDisplayableScenarioCategory(item.category))
  const improving = visible.filter((item) => item.trendDirection === 'improving').length
  const declining = visible.filter((item) => item.trendDirection === 'declining').length
  const peaks = visible
    .map((item) => item.percentOfRecentPeak)
    .filter((value): value is number => typeof value === 'number')
  const avgPeak =
    peaks.length > 0 ? Math.round(peaks.reduce((acc, value) => acc + value, 0) / peaks.length) : null

  return buildPerformanceSnapshot(
    [
      { label: 'Categories', value: String(visible.length) },
      { label: 'Improving', value: String(improving), trend: improving > 0 ? 'up' : 'flat' },
      { label: 'Declining', value: String(declining), trend: declining > 0 ? 'down' : 'flat' },
      ...(avgPeak !== null
        ? [{ label: 'Avg of recent peak', value: `${avgPeak}%`, numericValue: avgPeak }]
        : []),
    ],
    {
      id: options.id,
      title: options.title,
      question: options.question,
      headlineValue: avgPeak !== null ? `${avgPeak}%` : '—',
      headlineLabel: 'Average of recent peak',
      archetypeId: options.archetypeId,
    }
  )
}
