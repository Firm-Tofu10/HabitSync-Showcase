'use client'

import { memo, useMemo } from 'react'
import {
  Area,
  AreaChart as RAreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { TrendSeries } from '@/lib/visualization'

import { ChartEmpty, ChartFrame, ChartLoading, ChartTooltip, chartStateFor } from './chart-shared'
import { mergeTrendRows, shortDateTick, trendIsEmpty } from './chart-data'
import { chartTheme, paletteColor } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface AreaChartProps extends VisualizationDisplayProps {
  model: TrendSeries
}

function AreaChartComponent({ model, loading, compact, height, ...rest }: AreaChartProps) {
  const { rows, lineKeys } = useMemo(() => mergeTrendRows(model), [model])
  const state = chartStateFor({ loading }, trendIsEmpty(model))

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={height} compact={compact} />
  }

  const ariaLabel = `${model.title}: area chart with ${lineKeys.length} series over ${rows.length} points`

  return (
    <ChartFrame ariaLabel={ariaLabel} height={height} compact={compact} {...rest}>
      <ResponsiveContainer width="100%" height="100%">
        <RAreaChart data={rows} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
          <defs>
            {lineKeys.map((line, index) => (
              <linearGradient key={line.id} id={`area-${model.id}-${line.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={paletteColor(index)} stopOpacity={0.35} />
                <stop offset="100%" stopColor={paletteColor(index)} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid stroke={chartTheme.grid} strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="x"
            tickFormatter={shortDateTick}
            tick={{ fill: chartTheme.muted, fontSize: 11 }}
            stroke={chartTheme.border}
            minTickGap={16}
          />
          <YAxis
            tick={{ fill: chartTheme.muted, fontSize: 11 }}
            stroke={chartTheme.border}
            width={40}
          />
          <Tooltip
            content={<ChartTooltip unit={model.unit} />}
            cursor={{ stroke: chartTheme.border }}
          />
          {lineKeys.length > 1 && (
            <Legend wrapperStyle={{ fontSize: 12, color: chartTheme.muted }} />
          )}
          {lineKeys.map((line, index) => (
            <Area
              key={line.id}
              type="monotone"
              dataKey={line.id}
              name={line.label}
              stroke={paletteColor(index)}
              strokeWidth={2}
              fill={`url(#area-${model.id}-${line.id})`}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </RAreaChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}

export const AreaChart = memo(AreaChartComponent)
