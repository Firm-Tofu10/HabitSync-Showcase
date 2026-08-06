import {
  roundTo,
  type VisualizationModel,
  type VisualizationTrend,
} from '@/lib/visualization'
import { getArchetypePresentation, getDistributionEmptyMessage, getSnapshotEmptyMessage, getTrendEmptyMessage } from '@/lib/presentation/archetype-presentation'

import type {
  EvidenceExtras,
  EvidenceMetric,
  EvidenceModel,
  EvidenceSectionModel,
  EvidenceTagModel,
} from './evidence-types'

function fmt(value: number | null | undefined, unit = ''): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—'
  }
  return `${roundTo(value, 1)}${unit}`
}

function signed(value: number, unit = ''): string {
  const rounded = roundTo(value, 1)
  const prefix = rounded > 0 ? '+' : ''
  return `${prefix}${rounded}${unit}`
}

function trendFromDelta(delta: number): VisualizationTrend {
  if (delta > 0) return 'up'
  if (delta < 0) return 'down'
  return 'flat'
}

function trendWord(trend: VisualizationTrend): string {
  switch (trend) {
    case 'up':
      return 'improving'
    case 'down':
      return 'declining'
    case 'flat':
      return 'holding steady'
    default:
      return 'unclear'
  }
}

/**
 * Derive a structured evidence model from a visualization model.
 *
 * Pure reshaping of values the model already carries (which themselves come
 * from analytics/coaching via the Phase 8A translators). No new calculations.
 * Callers may pass `extras` to prepend/append richer explainability sections.
 */
export function buildModelEvidence(
  model: VisualizationModel,
  extras?: EvidenceExtras
): EvidenceModel {
  const base = deriveBaseEvidence(model)

  const sections: EvidenceSectionModel[] = [
    ...(extras?.prependSections ?? []),
    ...base.sections,
    ...(extras?.appendSections ?? []),
  ]

  return {
    summary: extras?.summary ?? base.summary,
    confidence: extras?.confidence ?? base.confidence,
    sections,
    emptyText: base.emptyText,
  }
}

function deriveBaseEvidence(model: VisualizationModel): EvidenceModel {
  switch (model.kind) {
    case 'trend_series':
      return trendEvidence(model)
    case 'bar_series':
      return barEvidence(model)
    case 'distribution_series':
      return distributionEvidence(model)
    case 'timeline_series':
      return timelineEvidence(model)
    case 'heatmap_series':
      return heatmapEvidence(model)
    case 'category_health':
      return categoryHealthEvidence(model)
    case 'performance_snapshot':
      return performanceEvidence(model)
    case 'readiness_snapshot':
      return readinessEvidence(model)
    case 'recommendation_snapshot':
      return recommendationEvidence(model)
    case 'skill_profile':
      return skillProfileEvidence(model)
    default: {
      const _exhaustive: never = model
      return _exhaustive
    }
  }
}

function trendEvidence(model: Extract<VisualizationModel, { kind: 'trend_series' }>): EvidenceModel {
  const unit = model.unit ?? ''
  const line = model.lines[0]
  const points = (line?.points ?? []).filter((point) => point.y !== null && point.y !== undefined)
  const copy = getArchetypePresentation(model.archetypeId)

  if (points.length === 0) {
    return { sections: [], emptyText: getTrendEmptyMessage(model.archetypeId) }
  }

  const first = points[0]
  const last = points[points.length - 1]
  const delta = (last.y as number) - (first.y as number)
  const trend = model.direction ?? line?.direction ?? trendFromDelta(delta)

  const recent = points
    .slice(-5)
    .reverse()
    .map((point) => `${point.x}: ${fmt(point.y, unit)}${point.label ? ` — ${point.label}` : ''}`)

  const plottedLabel =
    'evidenceTrendMetric' in copy ? copy.evidenceTrendMetric : 'Days plotted'
  const recentLabel =
    'evidenceTrendRecent' in copy ? copy.evidenceTrendRecent : 'Recent days'

  return {
    summary: `Latest ${fmt(last.y, unit)} — ${trendWord(trend)} (${signed(delta, unit)} since ${first.x}).`,
    sections: [
      {
        title: 'Current trend',
        metrics: [
          { label: 'Latest', value: fmt(last.y, unit), trend },
          { label: 'Starting', value: fmt(first.y, unit) },
          { label: 'Change', value: signed(delta, unit), trend },
          { label: plottedLabel, value: String(points.length) },
        ],
      },
      { title: recentLabel, bullets: recent },
      {
        title: 'Coach interpretation',
        bullets: [`Your ${line?.label ?? 'metric'} is ${trendWord(trend)} over the plotted window.`],
      },
    ],
  }
}

function barEvidence(model: Extract<VisualizationModel, { kind: 'bar_series' }>): EvidenceModel {
  const bars = [...model.bars].sort((a, b) => b.value - a.value)
  if (bars.length === 0) {
    return { sections: [], emptyText: 'No data recorded yet.' }
  }

  const total = bars.reduce((sum, bar) => sum + bar.value, 0)
  const metrics: EvidenceMetric[] = bars.map((bar) => ({
    label: bar.label,
    value: String(roundTo(bar.value, 1)),
    hint: bar.sublabel,
  }))

  return {
    summary: `${bars[0].label} leads with ${roundTo(bars[0].value, 1)}${model.axisLabel ? ` ${model.axisLabel.toLowerCase()}` : ''}.`,
    sections: [
      {
        title: 'Breakdown',
        description: total > 0 ? `Total: ${roundTo(total, 1)}` : undefined,
        metrics,
      },
    ],
  }
}

function distributionEvidence(
  model: Extract<VisualizationModel, { kind: 'distribution_series' }>
): EvidenceModel {
  if (model.total === 0 || model.bins.length === 0) {
    return { sections: [], emptyText: getDistributionEmptyMessage(model.archetypeId) }
  }

  const metrics: EvidenceMetric[] = model.bins.map((bin) => ({
    label: bin.label,
    value: `${bin.count}`,
  }))

  return {
    summary: `${model.total} samples across ${model.bins.length} buckets.`,
    sections: [{ title: 'Spread', metrics }],
  }
}

function timelineEvidence(
  model: Extract<VisualizationModel, { kind: 'timeline_series' }>
): EvidenceModel {
  if (model.events.length === 0) {
    return { sections: [], emptyText: 'No events recorded yet.' }
  }

  const bullets = model.events
    .slice(-8)
    .reverse()
    .map(
      (event) =>
        `${event.date}: ${event.label}${event.value !== null && event.value !== undefined ? ` (${fmt(event.value)})` : ''}`
    )

  return {
    summary: `${model.events.length} recorded events.`,
    sections: [{ title: 'Events', bullets }],
  }
}

function heatmapEvidence(
  model: Extract<VisualizationModel, { kind: 'heatmap_series' }>
): EvidenceModel {
  const activeDays = model.cells.filter((cell) => cell.value > 0).length
  if (activeDays === 0) {
    return { sections: [], emptyText: 'No activity recorded in this window yet.' }
  }

  const totalLogged = model.cells.reduce((sum, cell) => sum + cell.value, 0)

  return {
    summary: `${activeDays} active days in the current window.`,
    sections: [
      {
        title: 'Consistency',
        metrics: [
          { label: 'Active days', value: String(activeDays) },
          { label: 'Total logged', value: String(roundTo(totalLogged, 1)) },
          { label: 'Busiest day', value: String(roundTo(model.maxValue, 1)) },
        ],
      },
    ],
  }
}

function categoryHealthEvidence(
  model: Extract<VisualizationModel, { kind: 'category_health' }>
): EvidenceModel {
  if (model.entries.length === 0) {
    return { sections: [], emptyText: 'Import sessions to see category health.' }
  }

  const scored = [...model.entries].sort((a, b) => (a.score ?? 999) - (b.score ?? 999))
  const furthest = scored.find((entry) => entry.score !== null)

  const metrics: EvidenceMetric[] = scored.map((entry) => ({
    label: entry.label,
    value: entry.score === null ? '—' : `${roundTo(entry.score, 0)}% of recent peak`,
    trend: entry.trend,
    hint: entry.status,
  }))

  return {
    summary: furthest
      ? `${furthest.label} is furthest from its own recent best at ${roundTo(furthest.score ?? 0, 0)}% of recent peak. Values are relative per category, not a shared scale — see Weakness Snapshot for training priority.`
      : 'Current form by category is being established against each category’s recent peak.',
    sections: [{ title: 'Categories (percent of own recent peak)', metrics }],
  }
}

function performanceEvidence(
  model: Extract<VisualizationModel, { kind: 'performance_snapshot' }>
): EvidenceModel {
  if (model.metrics.length === 0 && !model.headlineValue) {
    return { sections: [], emptyText: getSnapshotEmptyMessage(model.archetypeId) }
  }

  const metrics: EvidenceMetric[] = model.metrics.map((metric) => ({
    label: metric.label,
    value: metric.value,
    trend: metric.trend,
    hint: metric.detail,
  }))

  const summaryParts = [model.headlineValue, model.headlineLabel].filter(Boolean)

  return {
    summary: summaryParts.length > 0 ? summaryParts.join(' — ') : undefined,
    sections: metrics.length > 0 ? [{ title: 'Supporting metrics', metrics }] : [],
  }
}

function readinessEvidence(
  model: Extract<VisualizationModel, { kind: 'readiness_snapshot' }>
): EvidenceModel {
  if (model.empty) {
    return {
      confidence: model.confidence,
      sections: [],
      emptyText: 'Readiness will appear once enough recent sessions are logged.',
    }
  }

  const gaugeValue = model.gauge ? `${roundTo(model.gauge.value, 0)}/${model.gauge.max}` : String(model.score)

  const sections: EvidenceSectionModel[] = [
    {
      title: 'Recovery & consistency signals',
      metrics: [
        { label: 'State', value: model.state },
        { label: 'Score', value: gaugeValue },
      ],
      bullets: model.evidence.length > 0 ? model.evidence : undefined,
    },
  ]

  if (model.confidence !== 'high') {
    sections.push({
      title: 'Known limitations',
      severity: model.confidence === 'low' ? 'high' : 'medium',
      bullets: [
        `Confidence is ${model.confidence}. Treat readiness as directional — logging more recent sessions and daily context sharpens it.`,
      ],
    })
  }

  return {
    summary: `Readiness is ${model.state} (${gaugeValue}).`,
    confidence: model.confidence,
    sections,
  }
}

function skillProfileEvidence(
  model: Extract<VisualizationModel, { kind: 'skill_profile' }>
): EvidenceModel {
  if (model.entries.length === 0) {
    return { sections: [], emptyText: 'Skill Profile builds up as categories accumulate sessions.' }
  }

  const scored = [...model.entries].sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
  const strongest = scored.find((entry) => entry.score !== null)
  const weakest = [...scored].reverse().find((entry) => entry.score !== null)

  const metrics: EvidenceMetric[] = scored.map((entry) => ({
    label: entry.label,
    value: entry.score === null ? '—' : `${roundTo(entry.score, 0)}%`,
    trend: entry.trend,
    hint: `${entry.confidence} confidence`,
  }))

  const summary = strongest
    ? `Strongest: ${strongest.label} (skill rating ${roundTo(strongest.score ?? 0, 0)})${weakest && weakest !== strongest ? `; weakest: ${weakest.label}.` : '.'}`
    : 'Skill Profile is being established.'

  const sections: EvidenceSectionModel[] = [
    {
      title: 'Estimated long-term ability by category (0–100 skill rating)',
      description:
        'Analytics Engine V2 preview. Blends weighted history (75%) with recent form (25%), then scales the result down for categories with little data \u2014 reflects durable ability, not today\u2019s form.',
      metrics,
    },
    {
      title: 'Known limitations',
      severity: model.confidence === 'low' ? 'high' : 'medium',
      bullets: [
        `Estimate confidence is ${model.confidence} (driven by weighted session volume per category).`,
        'Preview metric (Analytics Engine V2). Difficulty weighting, variance, and time-decay are planned — see docs/analytics-engine-v2.md.',
      ],
    },
  ]

  return { summary, confidence: model.confidence, sections }
}

function recommendationEvidence(
  model: Extract<VisualizationModel, { kind: 'recommendation_snapshot' }>
): EvidenceModel {
  if (model.items.length === 0) {
    return { sections: [], emptyText: 'No active recommendations — keep training.' }
  }

  const items = [...model.items].sort((a, b) => a.priority - b.priority)

  const sections: EvidenceSectionModel[] = items.map((item) => {
    const tags: EvidenceTagModel[] = item.suggestedScenarios.map((scenario) => ({
      label: scenario,
      tone: 'accent',
    }))
    return {
      title: `#${item.priority} ${item.label}`,
      severity: item.severity,
      bullets: [item.headline, ...item.evidence],
      tags: tags.length > 0 ? tags : undefined,
    }
  })

  return {
    summary: `Top priority: ${items[0].label}. ${items[0].headline}`,
    sections,
  }
}
