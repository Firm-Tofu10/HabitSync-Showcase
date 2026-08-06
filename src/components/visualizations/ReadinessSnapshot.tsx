'use client'

import { memo } from 'react'

import type { ReadinessSnapshot as ReadinessSnapshotModel } from '@/lib/visualization'

import { ChartEmpty, ChartLoading, MetricChip, MetricChipGrid, chartStateFor } from './chart-shared'
import { GaugeChart } from './GaugeChart'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface ReadinessSnapshotProps extends VisualizationDisplayProps {
  model: ReadinessSnapshotModel
}

function stateColor(state: string): string {
  switch (state) {
    case 'PEAK':
    case 'READY':
      return 'var(--success-border)'
    case 'WARMING_UP':
      return 'var(--warning-foreground)'
    case 'FATIGUED':
      return 'var(--error-foreground)'
    default:
      return chartTheme.muted
  }
}

/**
 * Split an evidence line ("Average warm-up share: 12.5%") into a label/value
 * pair for compact metric chips. Lines without a value keep the whole text as
 * the label.
 */
function toMetric(line: string): { label: string; value: string } {
  const separator = line.indexOf(': ')
  if (separator === -1) {
    return { label: line, value: '' }
  }
  return { label: line.slice(0, separator), value: line.slice(separator + 2) }
}

function ReadinessSnapshotComponent({ model, loading, compact, ...rest }: ReadinessSnapshotProps) {
  const state = chartStateFor({ loading }, model.empty === true)

  if (state === 'loading') {
    return <ChartLoading height={compact ? 120 : 180} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={compact ? 120 : 180} compact={compact} message="Readiness not available yet" />
  }

  const gauge = model.gauge ?? { min: 0, max: 100, value: model.score }
  const stateLabel = model.state.replace(/_/g, ' ')
  const metrics = model.evidence.map(toMetric)

  return (
    <div style={{ display: 'grid', gap: 14, ...rest.style }}>
      {/* Gauge stays central; the state doubles as the gauge caption so the
          color cue is always paired with a readable label. */}
      <div style={{ width: '100%', maxWidth: 220, margin: '0 auto' }}>
        <GaugeChart
          value={gauge.value}
          min={gauge.min}
          max={gauge.max}
          caption={stateLabel}
          color={stateColor(model.state)}
          compact={compact}
          ariaLabel={`Readiness ${stateLabel}, score ${Math.round(model.score)} of ${gauge.max}`}
        />
      </div>

      {metrics.length > 0 ? (
        <MetricChipGrid minWidth={140}>
          {metrics.map((metric) => (
            <MetricChip key={metric.label} label={metric.label} value={metric.value} />
          ))}
        </MetricChipGrid>
      ) : (
        <p style={{ margin: 0, fontSize: 13, color: chartTheme.muted }}>No supporting signals yet.</p>
      )}
    </div>
  )
}

export const ReadinessSnapshot = memo(ReadinessSnapshotComponent)
