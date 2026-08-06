import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import { isBetterPerformance, isValidMetricValue } from '@/lib/analytics/compare'
import { computeScenarioPersonalBests } from '@/lib/analytics/personal-best'
import type {
  CategoryTrendSummary,
  MetricDirection,
  SessionRecord,
  TrendDirection,
  TrendSummary,
} from '@/lib/analytics/types'

import { RECENT_RECORD_WINDOW_DAYS } from './constants'
import { classifyFormStatus } from './form-status'
import { buildPerformanceRecord, subtractDays } from './gaps'
import type { PerformanceRecord, PerformanceRecordGroup, ScopeType } from './types'

type BestCandidate = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  date: string
  logId: string
}

export type PerformanceAnalyticsInput = {
  sessions: SessionRecord[]
  trendSummaries: TrendSummary[]
  categoryTrendSummaries: CategoryTrendSummary[]
  referenceDate?: string
}

export type PerformanceAnalyticsResult = {
  scenarioRecords: PerformanceRecord[]
  categoryRecords: PerformanceRecord[]
}

/** Sessions whose date falls within the rolling window ending at referenceDate. */
export function filterSessionsInWindow(
  sessions: SessionRecord[],
  windowDays: number,
  referenceDate: string
): SessionRecord[] {
  const windowStart = subtractDays(referenceDate, windowDays)

  return sessions.filter(
    (session) => session.date >= windowStart && session.date <= referenceDate
  )
}

function accumulateCategoryBests(
  sessions: SessionRecord[]
): Map<string, BestCandidate> {
  const bestByGroup = new Map<string, BestCandidate>()

  for (const session of sessions) {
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

      const groupKey = `${category}:${metric.metricId}`
      const candidate: BestCandidate = {
        metricId: metric.metricId,
        metricName: metric.metricName,
        unit: metric.unit,
        direction: metric.direction,
        value: metric.value,
        date: session.date,
        logId: session.logId,
      }

      const current = bestByGroup.get(groupKey)
      if (
        !current ||
        isBetterPerformance(candidate, current, candidate.direction)
      ) {
        bestByGroup.set(groupKey, candidate)
      }
    }
  }

  return bestByGroup
}

function lookupBest(
  bests: Map<string, BestCandidate>,
  groupKey: string
): number | null {
  return bests.get(groupKey)?.value ?? null
}

function buildRecord(input: {
  scopeType: ScopeType
  scopeId: string
  scopeName: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  careerBest: number | null
  recentBest: number | null
  currentForm: number | null
  trendDirection: TrendDirection | null
  lastUpdated: string | null
}): PerformanceRecord {
  return buildPerformanceRecord(input, classifyFormStatus)
}

/** Build scenario-level performance records from trends and session bests. */
export function buildScenarioPerformanceRecords(
  sessions: SessionRecord[],
  trendSummaries: TrendSummary[],
  referenceDate: string
): PerformanceRecord[] {
  const recentSessions = filterSessionsInWindow(
    sessions,
    RECENT_RECORD_WINDOW_DAYS,
    referenceDate
  )

  const careerBests = new Map(
    computeScenarioPersonalBests(sessions).map((best) => [
      `${best.scenarioId}:${best.metricId}`,
      best.value,
    ])
  )

  const recentBests = new Map(
    computeScenarioPersonalBests(recentSessions).map((best) => [
      `${best.scenarioId}:${best.metricId}`,
      best.value,
    ])
  )

  return trendSummaries.map((trend) => {
    const groupKey = `${trend.scenarioId}:${trend.metricId}`

    return buildRecord({
      scopeType: 'scenario',
      scopeId: trend.scenarioId,
      scopeName: trend.scenarioName,
      metricId: trend.metricId,
      metricName: trend.metricName,
      unit: trend.unit,
      direction: trend.direction,
      careerBest: careerBests.get(groupKey) ?? null,
      recentBest: recentBests.get(groupKey) ?? null,
      currentForm: trend.lastFiveAverage,
      trendDirection: trend.trendDirection,
      lastUpdated: trend.lastSessionDate,
    })
  })
}

/** Build category-level performance records from trends and session bests. */
export function buildCategoryPerformanceRecords(
  sessions: SessionRecord[],
  categoryTrendSummaries: CategoryTrendSummary[],
  referenceDate: string
): PerformanceRecord[] {
  const recentSessions = filterSessionsInWindow(
    sessions,
    RECENT_RECORD_WINDOW_DAYS,
    referenceDate
  )

  const careerBests = accumulateCategoryBests(sessions)
  const recentBests = accumulateCategoryBests(recentSessions)

  return categoryTrendSummaries.map((trend) => {
    const groupKey = `${trend.category}:${trend.metricId}`

    return buildRecord({
      scopeType: 'category',
      scopeId: trend.category,
      scopeName: trend.category,
      metricId: trend.metricId,
      metricName: trend.metricName,
      unit: trend.unit,
      direction: trend.direction,
      careerBest: lookupBest(careerBests, groupKey),
      recentBest: lookupBest(recentBests, groupKey),
      currentForm: trend.lastFiveAverage,
      trendDirection: trend.trendDirection,
      lastUpdated: trend.lastSessionDate,
    })
  })
}

/** Compute scenario and category performance records together. */
export function buildPerformanceAnalytics(
  input: PerformanceAnalyticsInput
): PerformanceAnalyticsResult {
  const referenceDate =
    input.referenceDate ?? resolveCalendarReferenceDate()

  return {
    scenarioRecords: buildScenarioPerformanceRecords(
      input.sessions,
      input.trendSummaries,
      referenceDate
    ),
    categoryRecords: buildCategoryPerformanceRecords(
      input.sessions,
      input.categoryTrendSummaries,
      referenceDate
    ),
  }
}

export function groupScenarioPerformanceRecords(
  records: PerformanceRecord[]
): PerformanceRecordGroup[] {
  const groups = new Map<string, PerformanceRecordGroup>()

  for (const record of records) {
    if (record.scopeType !== 'scenario') {
      continue
    }

    const existing = groups.get(record.scopeId)
    if (existing) {
      existing.records.push(record)
      continue
    }

    groups.set(record.scopeId, {
      scopeId: record.scopeId,
      scopeName: record.scopeName,
      records: [record],
    })
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.scopeName.localeCompare(b.scopeName)
  )
}

export function groupCategoryPerformanceRecords(
  records: PerformanceRecord[]
): PerformanceRecordGroup[] {
  const groups = new Map<string, PerformanceRecordGroup>()

  for (const record of records) {
    if (record.scopeType !== 'category') {
      continue
    }

    const existing = groups.get(record.scopeId)
    if (existing) {
      existing.records.push(record)
      continue
    }

    groups.set(record.scopeId, {
      scopeId: record.scopeId,
      scopeName: record.scopeName,
      records: [record],
    })
  }

  return Array.from(groups.values()).sort((a, b) =>
    a.scopeName.localeCompare(b.scopeName)
  )
}

export function buildHabitScopeRecord(input: {
  scopeId: string
  scopeName: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  careerBest: number | null
  recentBest: number | null
  currentForm: number | null
  trendDirection: TrendDirection | null
  lastUpdated: string | null
}): PerformanceRecord {
  return buildRecord({
    scopeType: 'habit',
    ...input,
  })
}
