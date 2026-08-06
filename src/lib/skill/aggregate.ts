import { isBetterPerformance, isValidMetricValue } from '@/lib/analytics/compare'
import type { ScenarioCategory } from '@/lib/analytics/classification'
import type { MetricDirection, SessionRecord } from '@/lib/analytics/types'

import { attributeScenario } from './attribution'
import { percentOfBest } from './percent'
import type { SkillCapabilityEvent } from './types'

/** Primary metric preference when a category records several metrics. */
export const PRIMARY_SKILL_METRICS = ['Score', 'Accuracy'] as const

type MetricAccumulator = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  weightedSum: number
  weightSum: number
  best: { value: number; date: string; logId: string } | null
  sessionKeys: Set<string>
  lastDate: string | null
}

export type CategoryCapabilityAggregate = {
  category: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  weightedSessions: number
  weightedAverage: number | null
  bestValue: number | null
  historicalPercent: number | null
  sampleCount: number
  lastDate: string | null
}

function pickPrimaryAccumulator(
  byMetric: Map<string, MetricAccumulator>
): MetricAccumulator | null {
  const accumulators = Array.from(byMetric.values())
  for (const metricName of PRIMARY_SKILL_METRICS) {
    const match = accumulators.find((accumulator) => accumulator.metricName === metricName)
    if (match) {
      return match
    }
  }
  return accumulators[0] ?? null
}

export function sessionsToCapabilityEvents(
  sessions: SessionRecord[]
): SkillCapabilityEvent[] {
  const events: SkillCapabilityEvent[] = []

  for (const session of sessions) {
    if (!session.scenarioName) {
      continue
    }

    const { weights } = attributeScenario(session.scenarioName)

    for (const [categoryKey, weight] of Object.entries(weights)) {
      if (!weight || weight <= 0) {
        continue
      }

      for (const metric of session.metrics) {
        if (!isValidMetricValue(metric.value)) {
          continue
        }

        events.push({
          performedDateKey: session.date,
          scopeId: categoryKey,
          scopeName: categoryKey,
          attributionWeight: weight,
          metricId: metric.metricId,
          metricName: metric.metricName,
          unit: metric.unit,
          direction: metric.direction,
          value: metric.value,
          logId: session.logId,
        })
      }
    }
  }

  return events
}

export function aggregateCapabilityFromEvents(
  events: SkillCapabilityEvent[]
): CategoryCapabilityAggregate[] {
  const byCategory = new Map<string, Map<string, MetricAccumulator>>()

  for (const event of events) {
    let byMetric = byCategory.get(event.scopeId)
    if (!byMetric) {
      byMetric = new Map<string, MetricAccumulator>()
      byCategory.set(event.scopeId, byMetric)
    }

    let accumulator = byMetric.get(event.metricId)
    if (!accumulator) {
      accumulator = {
        metricId: event.metricId,
        metricName: event.metricName,
        unit: event.unit,
        direction: event.direction,
        weightedSum: 0,
        weightSum: 0,
        best: null,
        sessionKeys: new Set<string>(),
        lastDate: null,
      }
      byMetric.set(event.metricId, accumulator)
    }

    accumulator.weightedSum += event.attributionWeight * event.value
    accumulator.weightSum += event.attributionWeight
    if (event.logId) {
      accumulator.sessionKeys.add(event.logId)
    }
    if (accumulator.lastDate === null || event.performedDateKey > accumulator.lastDate) {
      accumulator.lastDate = event.performedDateKey
    }

    const candidate = {
      value: event.value,
      date: event.performedDateKey,
      logId: event.logId ?? event.performedDateKey,
    }
    if (
      accumulator.best === null ||
      isBetterPerformance(candidate, accumulator.best, event.direction)
    ) {
      accumulator.best = candidate
    }
  }

  const results: CategoryCapabilityAggregate[] = []

  for (const [category, byMetric] of byCategory.entries()) {
    const primary = pickPrimaryAccumulator(byMetric)
    if (!primary) {
      continue
    }

    const weightedAverage =
      primary.weightSum > 0 ? primary.weightedSum / primary.weightSum : null
    const bestValue = primary.best?.value ?? null

    results.push({
      category,
      metricId: primary.metricId,
      metricName: primary.metricName,
      unit: primary.unit,
      direction: primary.direction,
      weightedSessions: primary.weightSum,
      weightedAverage,
      bestValue,
      historicalPercent: percentOfBest(weightedAverage, bestValue, primary.direction),
      sampleCount: primary.sessionKeys.size,
      lastDate: primary.lastDate,
    })
  }

  return results.sort((a, b) => a.category.localeCompare(b.category))
}

export function isDisplayableSkillCategory(category: string): boolean {
  return category !== 'mixed'
}

export function filterDisplayableAggregates(
  aggregates: CategoryCapabilityAggregate[]
): CategoryCapabilityAggregate[] {
  return aggregates.filter((aggregate) => isDisplayableSkillCategory(aggregate.category))
}

export type { ScenarioCategory }
