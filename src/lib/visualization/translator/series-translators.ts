import {
  formatScenarioCategoryLabel,
  isDisplayableScenarioCategory,
  resolveScenarioClassification,
} from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification/types'
import type { SessionRecord } from '@/lib/analytics/types'

import type { BarSeries, BarSeriesDatum } from '../models/bar-series'
import type { DistributionBin, DistributionSeries } from '../models/distribution-series'
import type { HeatmapCell, HeatmapSeries } from '../models/heatmap-series'
import type { TrendSeries, TrendSeriesPoint } from '../models/trend-series'
import {
  WEEKDAY_LABELS_MONDAY_FIRST,
  addDays,
  countByDate,
  parseISODate,
  toISODate,
  weekdayMonday0,
} from '../utils/date'
import { normalizeIntensity, roundTo, safeMax } from '../utils/number'

function sessionMatchesMetric(
  session: SessionRecord,
  options: { metricId?: string; metricName?: string }
): SessionRecord['metrics'][number] | undefined {
  return session.metrics.find((candidate) =>
    options.metricId
      ? candidate.metricId === options.metricId
      : options.metricName
        ? candidate.metricName === options.metricName
        : false
  )
}

function sessionMatchesCategory(
  session: SessionRecord,
  category: ScenarioCategory | undefined
): boolean {
  if (!category) {
    return true
  }
  if (!session.scenarioId || !session.scenarioName) {
    return false
  }
  const resolved = resolveScenarioClassification({
    scenarioId: session.scenarioId,
    scenarioName: session.scenarioName,
  })
  return resolved.category === category
}

/** Category option for category-aware performance timelines (presentation). */
export type MetricTimelineCategoryOption = {
  category: Exclude<ScenarioCategory, 'unknown'>
  label: string
  sampleCount: number
}

/**
 * List displayable Aim categories that have samples for the selected metric.
 * Uses existing scenario classification — does not recompute metric values.
 */
export function listMetricTimelineCategories(
  sessions: SessionRecord[],
  options: { metricId?: string; metricName?: string }
): MetricTimelineCategoryOption[] {
  const counts = new Map<Exclude<ScenarioCategory, 'unknown'>, number>()

  for (const session of sessions) {
    if (!session.scenarioId || !session.scenarioName) {
      continue
    }
    if (!sessionMatchesMetric(session, options)) {
      continue
    }
    const { category } = resolveScenarioClassification({
      scenarioId: session.scenarioId,
      scenarioName: session.scenarioName,
    })
    if (!isDisplayableScenarioCategory(category) || category === 'mixed') {
      continue
    }
    counts.set(category, (counts.get(category) ?? 0) + 1)
  }

  return [...counts.entries()]
    .map(([category, sampleCount]) => ({
      category,
      label: formatScenarioCategoryLabel(category),
      sampleCount,
    }))
    .sort((left, right) => right.sampleCount - left.sampleCount || left.label.localeCompare(right.label))
}

/**
 * Build a raw performance timeline from session records for a single metric.
 *
 * Reuses recorded metric values verbatim (no smoothing / averaging). This is
 * the backbone for "Performance Timeline", "Accuracy History", and
 * "Reaction Time" visualizations — the caller selects the metric.
 *
 * Optional `category` filters to sessions classified into that Aim category so
 * Overview can show "Am I improving in Tracking?" without aggregating
 * unrelated categories onto one trend.
 *
 * Answers: "Am I improving?" (or the metric-specific / category-specific variant).
 */
export function buildMetricTimeline(
  sessions: SessionRecord[],
  options: {
    id: string
    title: string
    question: string
    metricId?: string
    metricName?: string
    archetypeId?: string
    /** When set, only include sessions classified into this category. */
    category?: ScenarioCategory
  }
): TrendSeries {
  const points: TrendSeriesPoint[] = []
  let unit: string | null = null
  let lineLabel = options.metricName ?? options.title

  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date))
  for (const session of sorted) {
    if (!sessionMatchesCategory(session, options.category)) {
      continue
    }
    const metric = sessionMatchesMetric(session, options)
    if (!metric) {
      continue
    }
    unit = metric.unit
    lineLabel = metric.metricName
    points.push({
      x: session.date,
      y: metric.value,
      label: session.scenarioName ?? undefined,
    })
  }

  const lineId = options.category
    ? `${options.metricId ?? options.metricName ?? 'metric'}:${options.category}`
    : options.metricId ?? options.metricName ?? 'metric'

  return {
    kind: 'trend_series',
    id: options.id,
    title: options.title,
    question: options.question,
    unit,
    archetypeId: options.archetypeId,
    empty: points.length === 0,
    xAxisLabel: 'Date',
    yAxisLabel: unit ?? undefined,
    lines: [
      {
        id: lineId,
        label: options.category
          ? `${lineLabel} · ${formatScenarioCategoryLabel(options.category) || options.category}`
          : lineLabel,
        points,
        categoryId: options.category,
      },
    ],
  }
}

/**
 * Build a trend series from pre-aggregated daily totals (e.g. water oz/day,
 * study minutes/day). Sums are computed by the caller from recorded values.
 */
export function buildDailyTotalTrend(
  dailyTotals: Map<string, number>,
  options: {
    id: string
    title: string
    question: string
    lineLabel: string
    unit?: string | null
    archetypeId?: string
  }
): TrendSeries {
  const points: TrendSeriesPoint[] = [...dailyTotals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, value]) => ({ x: date, y: value }))

  return {
    kind: 'trend_series',
    id: options.id,
    title: options.title,
    question: options.question,
    unit: options.unit ?? null,
    archetypeId: options.archetypeId,
    empty: points.length === 0,
    xAxisLabel: 'Date',
    yAxisLabel: options.unit ?? undefined,
    lines: [{ id: options.id, label: options.lineLabel, points }],
  }
}

export type MultiSeriesDailyTotals = {
  id: string
  label: string
  dailyTotals: ReadonlyMap<string, number>
}

/**
 * Multi-line daily trend from pre-aggregated totals (one line per series).
 * Optional continuous date fill makes inactive days visible as zeros — useful
 * for validating shared-streak gaps without inventing analytics.
 */
export function buildMultiSeriesDailyTrend(
  series: readonly MultiSeriesDailyTotals[],
  options: {
    id: string
    title: string
    question: string
    unit?: string | null
    archetypeId?: string
    /** Inclusive end of the filled window (yyyy-mm-dd). */
    referenceDate?: string
    /** Trailing weeks to fill when `referenceDate` is set (default 12). */
    weeks?: number
    /** When true (default), emit every day in the window with missing days as 0. */
    fillGaps?: boolean
  }
): TrendSeries {
  const fillGaps = options.fillGaps !== false
  const allDates = new Set<string>()
  for (const entry of series) {
    for (const date of entry.dailyTotals.keys()) {
      allDates.add(date)
    }
  }

  let orderedDates = [...allDates].sort((left, right) => left.localeCompare(right))

  if (fillGaps && options.referenceDate) {
    const weeks = Math.max(1, options.weeks ?? 12)
    const reference = parseISODate(options.referenceDate)
    if (reference) {
      const windowStart = addDays(reference, -(weeks * 7 - 1))
      const filled: string[] = []
      for (let cursor = windowStart; cursor.getTime() <= reference.getTime(); cursor = addDays(cursor, 1)) {
        filled.push(toISODate(cursor))
      }
      orderedDates = filled
    }
  }

  const lines = series.map((entry) => ({
    id: entry.id,
    label: entry.label,
    points: orderedDates.map((date) => ({
      x: date,
      y: entry.dailyTotals.get(date) ?? 0,
    })),
  }))

  const hasActivity = series.some((entry) =>
    [...entry.dailyTotals.values()].some((value) => value > 0)
  )

  return {
    kind: 'trend_series',
    id: options.id,
    title: options.title,
    question: options.question,
    unit: options.unit ?? null,
    archetypeId: options.archetypeId,
    empty: !hasActivity || orderedDates.length === 0,
    xAxisLabel: 'Date',
    yAxisLabel: options.unit ?? undefined,
    lines,
  }
}

/** Assemble a categorical bar series from pre-counted data. */
export function buildBarSeries(
  bars: BarSeriesDatum[],
  options: {
    id: string
    title: string
    question: string
    axisLabel?: string
    orientation?: 'vertical' | 'horizontal'
    archetypeId?: string
  }
): BarSeries {
  return {
    kind: 'bar_series',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: bars.length === 0,
    axisLabel: options.axisLabel,
    orientation: options.orientation ?? 'vertical',
    bars,
  }
}

/**
 * Bucket recorded numeric values into a fixed number of equal-width bins.
 * Pure histogram of existing values — introduces no new metric.
 */
export function buildDistributionSeries(
  values: number[],
  options: {
    id: string
    title: string
    question: string
    binCount?: number
    unit?: string | null
    archetypeId?: string
    formatBinLabel?: (start: number, end: number) => string
  }
): DistributionSeries {
  const finite = values.filter((value) => Number.isFinite(value))
  const binCount = Math.max(1, options.binCount ?? 5)

  if (finite.length === 0) {
    return {
      kind: 'distribution_series',
      id: options.id,
      title: options.title,
      question: options.question,
      unit: options.unit ?? null,
      archetypeId: options.archetypeId,
      empty: true,
      bins: [],
      total: 0,
    }
  }

  const min = Math.min(...finite)
  const max = Math.max(...finite)
  const span = max - min
  const width = span > 0 ? span / binCount : 1
  const formatLabel =
    options.formatBinLabel ??
    ((start: number, end: number) => `${roundTo(start, 1)}–${roundTo(end, 1)}`)

  const bins: DistributionBin[] = Array.from({ length: binCount }, (_, index) => {
    const start = min + width * index
    const end = index === binCount - 1 ? max : start + width
    return {
      label: formatLabel(start, end),
      count: 0,
      rangeStart: start,
      rangeEnd: end,
    }
  })

  for (const value of finite) {
    let index = span > 0 ? Math.floor((value - min) / width) : 0
    if (index >= binCount) {
      index = binCount - 1
    }
    if (index < 0) {
      index = 0
    }
    bins[index].count += 1
  }

  return {
    kind: 'distribution_series',
    id: options.id,
    title: options.title,
    question: options.question,
    unit: options.unit ?? null,
    archetypeId: options.archetypeId,
    empty: false,
    bins,
    total: finite.length,
  }
}

/**
 * Build a consistency-calendar heatmap from a list of recorded dates.
 *
 * Counts logged days per calendar date within a trailing window and normalizes
 * intensity for display. Pure aggregation of existing dates.
 *
 * Answers: "Am I building the habit?"
 */
export function buildConsistencyCalendar(
  dates: Array<string | null | undefined>,
  options: {
    id: string
    title: string
    question: string
    referenceDate?: string
    weeks?: number
    archetypeId?: string
  }
): HeatmapSeries {
  const weeks = Math.max(1, options.weeks ?? 12)
  const counts = countByDate(dates)

  const reference =
    parseISODate(options.referenceDate) ??
    parseISODate([...counts.keys()].sort().at(-1)) ??
    new Date()

  // Align the window end to the Sunday of the reference week (Monday-first grid).
  const referenceWeekday = weekdayMonday0(reference)
  const windowEnd = addDays(reference, 6 - referenceWeekday)
  const windowStart = addDays(windowEnd, -(weeks * 7 - 1))

  const cells: HeatmapCell[] = []
  const xLabels: string[] = []
  const maxValue = safeMax([...counts.values()])

  for (let week = 0; week < weeks; week += 1) {
    const weekStart = addDays(windowStart, week * 7)
    xLabels.push(toISODate(weekStart))
    for (let day = 0; day < 7; day += 1) {
      const cellDate = addDays(weekStart, day)
      const key = toISODate(cellDate)
      const value = counts.get(key) ?? 0
      cells.push({
        x: toISODate(weekStart),
        y: WEEKDAY_LABELS_MONDAY_FIRST[day],
        value,
        intensity: normalizeIntensity(value, maxValue),
        label: key,
      })
    }
  }

  return {
    kind: 'heatmap_series',
    id: options.id,
    title: options.title,
    question: options.question,
    archetypeId: options.archetypeId,
    empty: counts.size === 0,
    xLabels,
    yLabels: [...WEEKDAY_LABELS_MONDAY_FIRST],
    cells,
    maxValue,
  }
}
