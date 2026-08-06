'use client'

import { memo } from 'react'

import type { PerformanceSnapshot as PerformanceSnapshotModel } from '@/lib/visualization'
import { getSnapshotEmptyMessage } from '@/lib/presentation/archetype-presentation'

import { ChartEmpty, ChartLoading, MetricChip, MetricChipGrid, chartStateFor } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface PerformanceSnapshotProps extends VisualizationDisplayProps {
  model: PerformanceSnapshotModel
}

function PerformanceSnapshotComponent({ model, loading, compact, ...rest }: PerformanceSnapshotProps) {
  const isEmpty = model.empty === true || (model.metrics.length === 0 && !model.headlineValue)
  const state = chartStateFor({ loading }, isEmpty)

  if (state === 'loading') {
    return <ChartLoading height={compact ? 100 : 140} compact={compact} />
  }
  if (state === 'empty') {
    return (
      <ChartEmpty
        height={compact ? 100 : 140}
        compact={compact}
        message={getSnapshotEmptyMessage(model.archetypeId)}
      />
    )
  }

  return (
    <div style={{ display: 'grid', gap: compact ? 8 : 12, ...rest.style }}>
      {model.headlineValue && (
        <div>
          <div style={{ fontSize: compact ? 18 : 24, fontWeight: 800, lineHeight: 1.1 }}>
            {model.headlineValue}
          </div>
          {model.headlineLabel && (
            <div style={{ fontSize: compact ? 12 : 13, color: chartTheme.muted, marginTop: 2 }}>
              {model.headlineLabel}
            </div>
          )}
        </div>
      )}

      {model.metrics.length > 0 && (
        <MetricChipGrid minWidth={compact ? 100 : 132} style={compact ? { gap: 8 } : undefined}>
          {model.metrics.map((metric) => (
            <MetricChip
              key={metric.label}
              label={metric.label}
              value={metric.value}
              trend={metric.trend}
              detail={metric.detail}
            />
          ))}
        </MetricChipGrid>
      )}
    </div>
  )
}

export const PerformanceSnapshot = memo(PerformanceSnapshotComponent)
