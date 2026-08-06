import { isBetterPerformance, isValidMetricValue } from '@/lib/analytics/compare'
import type { TrendDirection } from '@/lib/analytics/types'

import { RECENT_RECORD_WINDOW_DAYS } from './constants'
import { buildPerformanceEvidence, countExecutionSamples } from './evidence'
import { classifyFormStatus } from './form-status'
import {
  buildPerformanceRecord,
  filterEventsInWindow,
} from './gaps'
import {
  buildPerformanceOverview,
  resolveAggregateTrend,
  resolveDominantFormStatus,
} from './overview'
import { buildHabitScopeRecord } from './records'
import {
  PERFORMANCE_ENGINE_VERSION,
  type CategoryFormSnapshot,
  type HabitPerformanceSignals,
  type PerformanceEvaluationContext,
  type PerformanceExecutionEvent,
  type PerformanceRecord,
  type PerformanceResult,
  type PerformanceScopeTrend,
} from './types'

type AssemblePerformanceResultInput = {
  context: PerformanceEvaluationContext
  scenarioRecords?: PerformanceRecord[]
  categoryRecords?: PerformanceRecord[]
  habitRecords?: PerformanceRecord[]
  categorySnapshots?: CategoryFormSnapshot[]
  sampleCount?: number
}

function groupEventsByMetric(
  events: PerformanceExecutionEvent[]
): Map<string, PerformanceExecutionEvent[]> {
  const groups = new Map<string, PerformanceExecutionEvent[]>()

  for (const event of events) {
    const key = `${event.scopeType}:${event.scopeId}:${event.metricId}`
    const bucket = groups.get(key) ?? []
    bucket.push(event)
    groups.set(key, bucket)
  }

  return groups
}

function bestValue(events: PerformanceExecutionEvent[]): number | null {
  if (events.length === 0) {
    return null
  }

  let best = events[0]
  for (const event of events) {
    if (
      isBetterPerformance(
        {
          value: event.value,
          date: event.performedDateKey,
          logId: event.logId ?? event.performedDateKey,
        },
        {
          value: best.value,
          date: best.performedDateKey,
          logId: best.logId ?? best.performedDateKey,
        },
        event.direction
      )
    ) {
      best = event
    }
  }

  return best.value
}

function lookupScopeTrend(
  scopeTrends: PerformanceScopeTrend[] | undefined,
  scopeType: PerformanceExecutionEvent['scopeType'],
  scopeId: string,
  metricId: string
): PerformanceScopeTrend | undefined {
  return scopeTrends?.find(
    (trend) =>
      trend.scopeType === scopeType &&
      trend.scopeId === scopeId &&
      trend.metricId === metricId
  )
}

function mapArchetypeTrend(
  direction: 'up' | 'flat' | 'down' | TrendDirection
): TrendDirection {
  if (direction === 'up' || direction === 'improving') {
    return 'improving'
  }
  if (direction === 'down' || direction === 'declining') {
    return 'declining'
  }
  if (direction === 'insufficient_data') {
    return 'insufficient_data'
  }
  return 'stable'
}

function buildRecordsFromSignals(
  context: PerformanceEvaluationContext,
  signals: HabitPerformanceSignals
): PerformanceRecord[] {
  const windowDays = signals.recentWindowDays ?? RECENT_RECORD_WINDOW_DAYS
  const recentEvents = filterEventsInWindow(
    signals.executionEvents,
    windowDays,
    context.referenceDate
  )
  const grouped = groupEventsByMetric(signals.executionEvents)
  const recentGrouped = groupEventsByMetric(recentEvents)
  const records: PerformanceRecord[] = []

  for (const [key, events] of grouped) {
    const sample = events[0]
    if (!sample || !isValidMetricValue(sample.value)) {
      continue
    }

    const recentSamples = recentGrouped.get(key) ?? []
    const scopeTrend = lookupScopeTrend(
      signals.scopeTrends,
      sample.scopeType,
      sample.scopeId,
      sample.metricId
    )

    const currentValues = recentSamples
      .map((event) => event.value)
      .filter(isValidMetricValue)
    const currentForm =
      scopeTrend?.rollingAverage ??
      (currentValues.length > 0
        ? currentValues.reduce((sum, value) => sum + value, 0) /
          currentValues.length
        : null)

    const lastUpdated =
      scopeTrend?.lastSessionDate ??
      [...events]
        .sort((a, b) => b.performedDateKey.localeCompare(a.performedDateKey))[0]
        ?.performedDateKey ??
      null

    records.push(
      buildPerformanceRecord(
        {
          scopeType: sample.scopeType,
          scopeId: sample.scopeId,
          scopeName: sample.scopeName,
          metricId: sample.metricId,
          metricName: sample.metricName,
          unit: sample.unit,
          direction: sample.direction,
          careerBest: bestValue(events),
          recentBest: bestValue(recentSamples),
          currentForm,
          trendDirection:
            scopeTrend?.trendDirection ?? mapArchetypeTrend('stable'),
          lastUpdated,
        },
        classifyFormStatus
      )
    )
  }

  return records.sort((a, b) => a.metricName.localeCompare(b.metricName))
}

export function assemblePerformanceResult(
  input: AssemblePerformanceResultInput
): PerformanceResult {
  const scenarioRecords = input.scenarioRecords ?? []
  const categoryRecords = input.categoryRecords ?? []
  const habitRecords = input.habitRecords ?? []
  const records = [...scenarioRecords, ...categoryRecords, ...habitRecords]
  const overview =
    categoryRecords.length > 0
      ? buildPerformanceOverview(categoryRecords)
      : buildPerformanceOverview(habitRecords)

  const partial = {
    scenarioRecords,
    categoryRecords,
    habitRecords,
  }
  const sampleCount =
    input.sampleCount ?? (countExecutionSamples(partial) || records.length)

  const evidence = buildPerformanceEvidence({
    records,
    sampleCount,
    referenceDate: input.context.referenceDate,
    archetypeId: input.context.archetypeId,
  })

  return {
    habitId: input.context.habitId,
    archetypeId: input.context.archetypeId,
    referenceDate: input.context.referenceDate,
    records,
    scenarioRecords,
    categoryRecords,
    habitRecords,
    dominantFormStatus: resolveDominantFormStatus(
      overview,
      habitRecords,
      scenarioRecords
    ),
    overview,
    aggregateTrend: resolveAggregateTrend(overview, habitRecords),
    confidence: evidence.confidence,
    categorySnapshots: input.categorySnapshots ?? [],
    evidence,
    engineVersion: PERFORMANCE_ENGINE_VERSION,
  }
}

/**
 * Deterministic Performance Engine — execution quality vs personal baselines.
 * Spec: docs/architecture/system-specifications/performance.md
 */
export function evaluatePerformance(
  context: PerformanceEvaluationContext,
  signals: HabitPerformanceSignals
): PerformanceResult {
  const habitRecords = buildRecordsFromSignals(context, signals)

  return assemblePerformanceResult({
    context,
    habitRecords,
    sampleCount: signals.executionEvents.length,
  })
}