'use client'

import { memo, useMemo } from 'react'
import { Line, LineChart as RLineChart, ResponsiveContainer } from 'recharts'

import type { TrendSeries } from '@/lib/visualization'

import { mergeTrendRows, trendIsEmpty } from './chart-data'
import { ChartEmpty } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface SparklineProps extends VisualizationDisplayProps {
  model: TrendSeries
  color?: string
}

/** Minimal axis-less trend line for inline / compact contexts. */
function SparklineComponent({ model, color = chartTheme.accent, height, ...rest }: SparklineProps) {
  const { rows, lineKeys } = useMemo(() => mergeTrendRows(model), [model])

  if (trendIsEmpty(model)) {
    return <ChartEmpty height={height ?? 40} compact message="No trend" />
  }

  const key = lineKeys[0]?.id ?? 'value'
  const resolvedHeight = height ?? 40

  return (
    <div
      role="img"
      aria-label={`${model.title}: sparkline over ${rows.length} points`}
      style={{ width: '100%', height: resolvedHeight, ...rest.style }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <RLineChart data={rows} margin={{ top: 4, right: 2, bottom: 2, left: 2 }}>
          <Line
            type="monotone"
            dataKey={key}
            stroke={color}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </RLineChart>
      </ResponsiveContainer>
    </div>
  )
}

export const Sparkline = memo(SparklineComponent)
