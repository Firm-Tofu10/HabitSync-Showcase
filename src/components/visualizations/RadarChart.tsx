'use client'

import { memo, useMemo } from 'react'
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RRadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

import type { CategoryHealthModel } from '@/lib/visualization'

import { ChartEmpty, ChartFrame, ChartLoading, ChartTooltip, chartStateFor } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface RadarChartProps extends VisualizationDisplayProps {
  model: CategoryHealthModel
}

function RadarChartComponent({ model, loading, compact, height, ...rest }: RadarChartProps) {
  const rows = useMemo(
    () =>
      model.entries.map((entry) => ({
        subject: entry.label,
        value: entry.score ?? 0,
        status: entry.status,
      })),
    [model]
  )
  // A radar needs at least 3 axes to be meaningful.
  const state = chartStateFor({ loading }, model.empty === true || rows.length < 3)

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return (
      <ChartEmpty
        height={height}
        compact={compact}
        message="Not enough categories yet"
        hint="Radar needs at least 3 skills with data."
      />
    )
  }

  const ariaLabel = `${model.title}: radar chart across ${rows.length} categories`

  return (
    <ChartFrame ariaLabel={ariaLabel} height={height} compact={compact} {...rest}>
      <ResponsiveContainer width="100%" height="100%">
        <RRadarChart data={rows} outerRadius="72%">
          <PolarGrid stroke={chartTheme.grid} />
          <PolarAngleAxis dataKey="subject" tick={{ fill: chartTheme.muted, fontSize: 11 }} />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ fill: chartTheme.muted, fontSize: 10 }}
            stroke={chartTheme.border}
          />
          <Radar
            dataKey="value"
            name="% of recent best"
            stroke={chartTheme.accent}
            fill={chartTheme.accent}
            fillOpacity={0.25}
            isAnimationActive={false}
          />
          <Tooltip content={<ChartTooltip unit="%" />} />
        </RRadarChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}

export const RadarChart = memo(RadarChartComponent)
