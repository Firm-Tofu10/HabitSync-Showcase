import type { MetricDirection, SessionRecord, TrendDirection } from './types'

export const TREND_WINDOW_SIZE = 5
export const TREND_STABLE_EPSILON = 1e-9

export type TrendMetricSample = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  date: string
  logId: string
}

export type ComputedTrend = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  latestValue: number | null
  lastFiveAverage: number | null
  previousFiveAverage: number | null
  absoluteChange: number | null
  percentChange: number | null
  trendDirection: TrendDirection
  sessionSampleCount: number
  lastSessionDate: string | null
}

export type TrendChangeDisplay = Pick<
  ComputedTrend,
  'unit' | 'absoluteChange' | 'percentChange'
>

/** Chronological session order for trend sample streams. */
export function sortSessionsChronologically(
  sessions: SessionRecord[]
): SessionRecord[] {
  return [...sessions].sort((a, b) => {
    const timestampCompare = a.performedAt.localeCompare(b.performedAt)
    if (timestampCompare !== 0) {
      return timestampCompare
    }

    const dateCompare = a.date.localeCompare(b.date)
    if (dateCompare !== 0) {
      return dateCompare
    }

    return a.logId.localeCompare(b.logId)
  })
}

function average(values: number[]): number | null {
  if (values.length === 0) {
    return null
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function classifyTrendDirection(
  lastFiveAverage: number,
  previousFiveAverage: number,
  direction: MetricDirection
): TrendDirection {
  const delta = lastFiveAverage - previousFiveAverage

  if (Math.abs(delta) <= TREND_STABLE_EPSILON) {
    return 'stable'
  }

  if (direction === 'lower_better') {
    return delta < 0 ? 'improving' : 'declining'
  }

  return delta > 0 ? 'improving' : 'declining'
}

/** Compute trend metrics from a chronologically ordered metric sample stream. */
export function computeTrendFromSamples(
  samples: TrendMetricSample[]
): ComputedTrend {
  const { metricId, metricName, unit, direction } = samples[0]
  const values = samples.map((sample) => sample.value)
  const latestValue = values.at(-1) ?? null
  const lastSample = samples.at(-1) ?? null
  const lastFiveValues = values.slice(
    Math.max(0, values.length - TREND_WINDOW_SIZE)
  )
  const previousFiveValues = values.slice(
    Math.max(0, values.length - TREND_WINDOW_SIZE * 2),
    Math.max(0, values.length - TREND_WINDOW_SIZE)
  )

  const lastFiveAverage = average(lastFiveValues)
  const previousFiveAverage = average(previousFiveValues)

  if (
    lastFiveAverage === null ||
    previousFiveAverage === null ||
    values.length < TREND_WINDOW_SIZE + 1
  ) {
    return {
      metricId,
      metricName,
      unit,
      direction,
      latestValue,
      lastFiveAverage,
      previousFiveAverage,
      absoluteChange: null,
      percentChange: null,
      trendDirection: 'insufficient_data',
      sessionSampleCount: samples.length,
      lastSessionDate: lastSample?.date ?? null,
    }
  }

  const absoluteChange = lastFiveAverage - previousFiveAverage
  const percentChange =
    previousFiveAverage === 0
      ? null
      : (absoluteChange / previousFiveAverage) * 100

  return {
    metricId,
    metricName,
    unit,
    direction,
    latestValue,
    lastFiveAverage,
    previousFiveAverage,
    absoluteChange,
    percentChange,
    trendDirection: classifyTrendDirection(
      lastFiveAverage,
      previousFiveAverage,
      direction
    ),
    sessionSampleCount: samples.length,
    lastSessionDate: lastSample?.date ?? null,
  }
}
