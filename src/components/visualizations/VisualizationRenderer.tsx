'use client'

import { memo } from 'react'

import type { VisualizationConfidence, VisualizationModel } from '@/lib/visualization'

import { AreaChart } from './AreaChart'
import { BarChart } from './BarChart'
import { CategoryHealth } from './CategoryHealth'
import { ChartCard } from './ChartCard'
import { DonutChart } from './DonutChart'
import { HeatmapCalendar } from './HeatmapCalendar'
import { LineChart } from './LineChart'
import { PerformanceSnapshot } from './PerformanceSnapshot'
import { ReadinessSnapshot } from './ReadinessSnapshot'
import { RecommendationSnapshot } from './RecommendationSnapshot'
import { SkillProfile } from './SkillProfile'
import { Timeline } from './Timeline'
import type { VisualizationDisplayProps } from './types'
import { buildModelEvidence, ExpandableEvidencePanel, type EvidenceExtras } from './evidence'

export interface VisualizationRendererProps extends VisualizationDisplayProps {
  model: VisualizationModel
  /** Wrap the visualization in a ChartCard (default true). */
  card?: boolean
  /** Show the (currently non-functional) expand affordance without evidence. */
  expandable?: boolean
  onExpand?: () => void
  /**
   * Phase 8D: build a drill-down evidence panel from the model and reveal it
   * via the ChartCard expand affordance.
   */
  explain?: boolean
  /** Optional richer explainability sections merged into the derived evidence. */
  evidenceExtras?: EvidenceExtras
  /** Start the evidence panel expanded (uncontrolled). */
  defaultExpanded?: boolean
}

/**
 * Render the correct visualization component for a model based on its `kind`.
 * Pages never choose the component themselves — they hand a model to this
 * renderer.
 *
 *   trend_series           → LineChart
 *   bar_series             → BarChart
 *   distribution_series    → DonutChart
 *   timeline_series        → Timeline
 *   heatmap_series         → HeatmapCalendar
 *   category_health        → CategoryHealth (radar + list)
 *   performance_snapshot   → PerformanceSnapshot
 *   readiness_snapshot     → ReadinessSnapshot (gauge)
 *   recommendation_snapshot→ RecommendationSnapshot (priority cards)
 *   skill_profile          → SkillProfile (radar + list, long-term strengths)
 */
function renderBody(model: VisualizationModel, display: VisualizationDisplayProps) {
  switch (model.kind) {
    case 'trend_series':
      return <LineChart model={model} {...display} />
    case 'bar_series':
      return <BarChart model={model} {...display} />
    case 'distribution_series':
      return <DonutChart model={model} {...display} />
    case 'timeline_series':
      return <Timeline model={model} {...display} />
    case 'heatmap_series':
      return <HeatmapCalendar model={model} {...display} />
    case 'category_health':
      return <CategoryHealth model={model} {...display} />
    case 'performance_snapshot':
      return <PerformanceSnapshot model={model} {...display} />
    case 'readiness_snapshot':
      return <ReadinessSnapshot model={model} {...display} />
    case 'recommendation_snapshot':
      return <RecommendationSnapshot model={model} {...display} />
    case 'skill_profile':
      return <SkillProfile model={model} {...display} />
    default: {
      // Exhaustiveness guard — a new model kind must be handled above.
      const _exhaustive: never = model
      return _exhaustive
    }
  }
}

function confidenceFor(model: VisualizationModel): VisualizationConfidence | undefined {
  if (model.kind === 'readiness_snapshot' || model.kind === 'skill_profile') {
    return model.confidence
  }
  return undefined
}

/** Also export the raw AreaChart alternative for trend series (opt-in). */
export { AreaChart }

function VisualizationRendererComponent({
  model,
  card = true,
  expandable,
  onExpand,
  explain,
  evidenceExtras,
  defaultExpanded,
  ...display
}: VisualizationRendererProps) {
  const body = renderBody(model, display)

  if (!card) {
    return <>{body}</>
  }

  const evidence = explain ? buildModelEvidence(model, evidenceExtras) : undefined

  return (
    <ChartCard
      title={model.title}
      subtitle={model.description}
      question={model.question}
      confidence={confidenceFor(model)}
      compact={display.compact}
      fullWidth={display.fullWidth}
      expandable={expandable || Boolean(evidence)}
      expandContent={evidence ? <ExpandableEvidencePanel model={evidence} /> : undefined}
      defaultExpanded={defaultExpanded}
      onExpand={onExpand}
    >
      {body}
    </ChartCard>
  )
}

export const VisualizationRenderer = memo(VisualizationRendererComponent)
