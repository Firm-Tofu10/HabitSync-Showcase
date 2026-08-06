import type {
  ActivitySummaryMetric,
  ActivitySummaryMetricGroup,
  HabitActivitySummary,
} from './types'

const GROUP_ORDER: ActivitySummaryMetricGroup[] = [
  'activity',
  'consistency',
  'general',
]

const GROUP_LABELS: Record<ActivitySummaryMetricGroup, string> = {
  activity: 'Activity',
  consistency: 'Consistency',
  general: 'Summary',
}

export function groupActivitySummaryMetrics(
  metrics: ActivitySummaryMetric[]
): Array<{ group: ActivitySummaryMetricGroup; label: string; metrics: ActivitySummaryMetric[] }> {
  const buckets = new Map<ActivitySummaryMetricGroup, ActivitySummaryMetric[]>()

  for (const metric of metrics) {
    const group = metric.group ?? 'general'
    const existing = buckets.get(group) ?? []
    existing.push(metric)
    buckets.set(group, existing)
  }

  return GROUP_ORDER.filter((group) => buckets.has(group)).map((group) => ({
    group,
    label: GROUP_LABELS[group],
    metrics: buckets.get(group) ?? [],
  }))
}

export function shouldRenderGroupedActivitySummary(summary: HabitActivitySummary): boolean {
  const groups = new Set(
    summary.metrics.map((metric) => metric.group ?? 'general')
  )
  return groups.has('activity') && groups.has('consistency')
}

export { GROUP_LABELS }
