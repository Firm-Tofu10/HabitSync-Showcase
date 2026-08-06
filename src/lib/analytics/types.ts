import type { ScenarioCategory } from '@/lib/analytics/classification/types'

/** Metric direction from `metrics.direction`. */
export type MetricDirection = 'higher_better' | 'lower_better'

/** One metric value recorded in a session. */
export type SessionMetricValue = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
}

/** Normalized session with metric values for analytics. */
export type SessionRecord = {
  logId: string
  /** Performed calendar day (YYYY-MM-DD) — use for all date-based analytics. */
  date: string
  /** When the activity happened (ISO). */
  performedAt: string
  /** When the log row was created (ISO); audit/history only. */
  loggedAt: string | null
  /** @deprecated Prefer performedAt. Kept for import ordering compatibility. */
  sessionTimestamp: string | null
  scenarioId: string | null
  scenarioName: string | null
  source: string
  metrics: SessionMetricValue[]
}

/** Log row formatted for the logs UI (imported + manual). */
export type LogDisplayRecord = {
  logId: string
  /** Performed calendar day (YYYY-MM-DD) — use for all date-based analytics. */
  date: string
  /** When the activity happened (ISO). */
  performedAt: string
  /** When the log row was created (ISO); audit/history only. */
  loggedAt: string | null
  /** @deprecated Prefer performedAt. Kept for import ordering compatibility. */
  sessionTimestamp: string | null
  scenarioId: string | null
  scenarioName: string | null
  source: string
  /** True when metrics come from log_entries (imported sessions). */
  isImported: boolean
  score: number | null
  accuracy: number | null
  kills: number | null
  misses: number | null
  /**
   * Raw log metadata when fetched (Checkoff outcomes, session context, etc.).
   * Optional — older fixtures and metric-only paths may omit it.
   */
  metadata?: Record<string, unknown> | null
}

/** Habit-wide personal best for a single metric. */
export type PersonalBest = {
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  date: string
  scenarioName: string | null
  logId: string
}

/** Personal best for a single metric within one scenario. */
export type ScenarioPersonalBest = {
  scenarioId: string
  scenarioName: string
  metricId: string
  metricName: string
  unit: string | null
  direction: MetricDirection
  value: number
  date: string
  logId: string
}

/** Scenario personal bests grouped for display. */
export type ScenarioPersonalBestGroup = {
  scenarioId: string
  scenarioName: string
  bests: ScenarioPersonalBest[]
}

/** Direction-aware trend classification for a metric. */
export type TrendDirection =
  | 'improving'
  | 'declining'
  | 'stable'
  | 'insufficient_data'

/** Scenario-scoped trend summary for a single metric series. */
export type TrendSummary = {
  scenarioId: string
  scenarioName: string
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
  /** Sessions in this scenario contributing to the metric series. */
  sessionSampleCount: number
  /** Date of the latest session sample in the series. */
  lastSessionDate: string | null
}

/** Scenario-scoped trend rows grouped for display. */
export type ScenarioTrendGroup = {
  scenarioId: string
  scenarioName: string
  sessionSampleCount: number
  lastSessionDate: string | null
  trends: TrendSummary[]
}

/** Category-scoped trend summary for a single metric series. */
export type CategoryTrendSummary = {
  category: ScenarioCategory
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
  scenarioCount: number
}

/** Category trend rows grouped for collapsible display. */
export type CategoryTrendGroup = {
  category: ScenarioCategory
  scenarioCount: number
  sessionSampleCount: number
  lastSessionDate: string | null
  trendStatus: TrendDirection
  trends: CategoryTrendSummary[]
}

/** Compact category activity summary for summary cards. */
export type CategoryActivitySummary = {
  category: ScenarioCategory
  scenarioCount: number
  sessionSampleCount: number
  lastSessionDate: string | null
  trendStatus: TrendDirection
}
