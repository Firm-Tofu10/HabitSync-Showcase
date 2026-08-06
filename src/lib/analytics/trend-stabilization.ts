import { resolveCalendarReferenceDate } from '@/lib/logs'
import { resolveScenarioClassification } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import {
  type TrendMetricSample,
} from './trend-core'
import type { CategoryTrendSummary, LogDisplayRecord, TrendDirection } from './types'

/** Coaching-only window size — wider than raw last-5 to dampen single-block noise. */
export const COACHING_TREND_WINDOW_SIZE = 10
export const COACHING_RECENT_SEGMENT_SIZE = 3
export const COACHING_RECENT_PRACTICE_DAYS = 2
export const COACHING_VOLATILITY_PCT_THRESHOLD = 200

export type TrendConfidence = 'high' | 'medium' | 'low'

export type StabilizedTrendMetadata = {
  category: ScenarioCategory
  rawTrendDirection: TrendDirection
  coachingTrendDirection: TrendDirection
  confidence: TrendConfidence
  recentlyPracticed: boolean
  suppressDecliningWeakness: boolean
  rationale: string
  rawPercentChange: number | null
  coachingPercentChange: number | null
}

export type CoachingTrendStabilizationInput = {
  rawSummaries: CategoryTrendSummary[]
  logs: LogDisplayRecord[]
  referenceDate?: string
  coachingWindowSize?: number
  recentPracticeDays?: number
}

function parseDate(value: string): Date {
  return new Date(`${value}T00:00:00`)
}

function daysSince(date: string, referenceDate: string): number {
  const diffMs =
    parseDate(referenceDate).getTime() - parseDate(date).getTime()
  return Math.floor(diffMs / (1000 * 60 * 60 * 24))
}

function getLogSortDate(log: LogDisplayRecord): string {
  return log.date
}

function average(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function collectCategoryScoreSamples(
  logs: LogDisplayRecord[],
  category: ScenarioCategory
): TrendMetricSample[] {
  const samples: TrendMetricSample[] = []

  const sorted = [...logs].sort((a, b) => {
    const dateCompare = getLogSortDate(a).localeCompare(getLogSortDate(b))
    if (dateCompare !== 0) return dateCompare
    return a.logId.localeCompare(b.logId)
  })

  for (const log of sorted) {
    if (!log.scenarioId || !log.scenarioName || log.score === null) continue
    const { category: logCategory } = resolveScenarioClassification({
      scenarioId: log.scenarioId,
      scenarioName: log.scenarioName,
    })
    if (logCategory !== category) continue

    samples.push({
      metricId: 'coaching-score',
      metricName: 'Score',
      unit: 'points',
      direction: 'higher_better',
      value: log.score,
      date: getLogSortDate(log),
      logId: log.logId,
    })
  }

  return samples
}

function classifyCoachingTrendDirection(
  lastAverage: number,
  previousAverage: number
): TrendDirection {
  const delta = lastAverage - previousAverage
  if (Math.abs(delta) <= 1e-9) return 'stable'
  return delta > 0 ? 'improving' : 'declining'
}

function computeWeightedCoachingTrend(
  samples: TrendMetricSample[],
  windowSize: number
): {
  trendDirection: TrendDirection
  percentChange: number | null
  lastSessionDate: string | null
} {
  if (samples.length < COACHING_RECENT_SEGMENT_SIZE + 1) {
    return {
      trendDirection: 'insufficient_data',
      percentChange: null,
      lastSessionDate: samples.at(-1)?.date ?? null,
    }
  }

  const windowed = samples.slice(-windowSize)
  const recentValues = windowed
    .slice(-COACHING_RECENT_SEGMENT_SIZE)
    .map((sample) => sample.value)
  const priorValues = windowed
    .slice(0, Math.max(0, windowed.length - COACHING_RECENT_SEGMENT_SIZE))
    .map((sample) => sample.value)

  const recentAverage = average(recentValues)
  const priorAverage = average(priorValues)

  if (recentAverage === null || priorAverage === null || priorValues.length === 0) {
    return {
      trendDirection: 'insufficient_data',
      percentChange: null,
      lastSessionDate: windowed.at(-1)?.date ?? null,
    }
  }

  const percentChange =
    priorAverage === 0 ? null : ((recentAverage - priorAverage) / priorAverage) * 100

  return {
    trendDirection: classifyCoachingTrendDirection(recentAverage, priorAverage),
    percentChange,
    lastSessionDate: windowed.at(-1)?.date ?? null,
  }
}

function classifyConfidence(input: {
  sessionSampleCount: number
  rawPercentChange: number | null
  rawDirection: TrendDirection
  coachingDirection: TrendDirection
}): TrendConfidence {
  const volatile =
    input.rawPercentChange !== null &&
    Math.abs(input.rawPercentChange) >= COACHING_VOLATILITY_PCT_THRESHOLD
  const disagree = input.rawDirection !== input.coachingDirection

  if (input.sessionSampleCount >= 10 && !volatile && !disagree) {
    return 'high'
  }

  if (input.sessionSampleCount < 6 || volatile || disagree) {
    return 'low'
  }

  return 'medium'
}

function resolveCoachingTrendDirection(input: {
  rawDirection: TrendDirection
  coachingDirection: TrendDirection
  confidence: TrendConfidence
  recentlyPracticed: boolean
  neglected: boolean
}): { direction: TrendDirection; suppressDecliningWeakness: boolean; rationale: string } {
  if (input.neglected) {
    return {
      direction: input.rawDirection,
      suppressDecliningWeakness: false,
      rationale: 'Neglect signal preserved; inactivity dominates short-term noise.',
    }
  }

  if (
    input.recentlyPracticed &&
    input.rawDirection === 'declining' &&
    (input.coachingDirection === 'improving' || input.coachingDirection === 'stable')
  ) {
    return {
      direction: input.coachingDirection,
      suppressDecliningWeakness: true,
      rationale:
        'Recent practice with stable/improving coaching window; raw last-5 decline suppressed.',
    }
  }

  if (input.confidence === 'low' && input.coachingDirection !== 'insufficient_data') {
    return {
      direction: input.coachingDirection,
      suppressDecliningWeakness: input.rawDirection === 'declining',
      rationale:
        'Low-confidence raw trend; coaching window used to reduce single-block volatility.',
    }
  }

  if (
    input.rawDirection === 'declining' &&
    input.coachingDirection === 'improving'
  ) {
    return {
      direction: 'improving',
      suppressDecliningWeakness: true,
      rationale:
        'Coaching window improving while raw last-5 still declining; recovery trend prioritized.',
    }
  }

  return {
    direction: input.rawDirection,
    suppressDecliningWeakness: false,
    rationale: 'Raw and coaching trends aligned or coaching data insufficient.',
  }
}

function getScoreSummary(
  summaries: CategoryTrendSummary[],
  category: ScenarioCategory
): CategoryTrendSummary | undefined {
  return summaries.find(
    (summary) => summary.category === category && summary.metricName === 'Score'
  )
}

/**
 * Build coaching-layer trend summaries without modifying raw trend calculations.
 * Uses a wider weighted window and recent-practice rules to reduce weakness churn.
 */
export function buildCoachingTrendSummaries(
  input: CoachingTrendStabilizationInput
): { summaries: CategoryTrendSummary[]; metadata: StabilizedTrendMetadata[] } {
  const referenceDate =
    resolveCalendarReferenceDate(input.referenceDate)
  const coachingWindowSize = input.coachingWindowSize ?? COACHING_TREND_WINDOW_SIZE
  const recentPracticeDays = input.recentPracticeDays ?? COACHING_RECENT_PRACTICE_DAYS

  const categories = new Set(
    input.rawSummaries.map((summary) => summary.category)
  )
  const metadata: StabilizedTrendMetadata[] = []
  const summaries = input.rawSummaries.map((summary) => ({ ...summary }))

  for (const category of categories) {
    const rawScore = getScoreSummary(input.rawSummaries, category)
    if (!rawScore) continue

    const samples = collectCategoryScoreSamples(input.logs, category)
    const coachingTrend = computeWeightedCoachingTrend(samples, coachingWindowSize)
    const lastSessionDate = coachingTrend.lastSessionDate ?? rawScore.lastSessionDate
    const recentlyPracticed =
      lastSessionDate !== null &&
      daysSince(lastSessionDate, referenceDate) <= recentPracticeDays
    const neglected =
      lastSessionDate === null ||
      daysSince(lastSessionDate, referenceDate) > 14

    const confidence = classifyConfidence({
      sessionSampleCount: rawScore.sessionSampleCount,
      rawPercentChange: rawScore.percentChange,
      rawDirection: rawScore.trendDirection,
      coachingDirection: coachingTrend.trendDirection,
    })

    const resolved = resolveCoachingTrendDirection({
      rawDirection: rawScore.trendDirection,
      coachingDirection: coachingTrend.trendDirection,
      confidence,
      recentlyPracticed,
      neglected,
    })

    metadata.push({
      category,
      rawTrendDirection: rawScore.trendDirection,
      coachingTrendDirection: resolved.direction,
      confidence,
      recentlyPracticed,
      suppressDecliningWeakness: resolved.suppressDecliningWeakness,
      rationale: resolved.rationale,
      rawPercentChange: rawScore.percentChange,
      coachingPercentChange: coachingTrend.percentChange,
    })

    for (const summary of summaries) {
      if (summary.category !== category) continue
      if (summary.metricName === 'Score') {
        summary.trendDirection = resolved.direction
        if (coachingTrend.percentChange !== null) {
          summary.percentChange = coachingTrend.percentChange
        }
      } else if (summary.metricName === 'Accuracy' || summary.metricName === 'Kills') {
        if (resolved.suppressDecliningWeakness && summary.trendDirection === 'declining') {
          summary.trendDirection = resolved.direction
        }
      }
    }
  }

  return { summaries, metadata }
}
