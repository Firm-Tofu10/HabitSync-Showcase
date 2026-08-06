'use client'

import { memo, useMemo } from 'react'
import {
  Bar,
  BarChart as RBarChart,
  Cell,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { BarSeries } from '@/lib/visualization'

import { ChartEmpty, ChartFrame, ChartLoading, ChartTooltip, chartStateFor } from './chart-shared'
import { chartTheme, colorForCategory } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface BarChartProps extends VisualizationDisplayProps {
  model: BarSeries
}

function BarChartComponent({ model, loading, compact, height, ...rest }: BarChartProps) {
  const rows = useMemo(
    () =>
      model.bars.map((bar, index) => ({
        label: bar.label,
        value: bar.value,
        sublabel: bar.sublabel,
        color: colorForCategory(bar.categoryId, index),
      })),
    [model]
  )
  const state = chartStateFor({ loading }, model.empty === true || rows.length === 0)
  const horizontal = model.orientation === 'horizontal'

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={height} compact={compact} />
  }

  const ariaLabel = `${model.title}: bar chart comparing ${rows.length} items`

  return (
    <ChartFrame ariaLabel={ariaLabel} height={height} compact={compact} {...rest}>
      <ResponsiveContainer width="100%" height="100%">
        <RBarChart
          data={rows}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 12, bottom: 4, left: horizontal ? 8 : -8 }}
        >
          <CartesianGrid stroke={chartTheme.grid} strokeDasharray="3 3" horizontal={!horizontal} vertical={horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={{ fill: chartTheme.muted, fontSize: 11 }} stroke={chartTheme.border} />
              <YAxis
                type="category"
                dataKey="label"
                tick={{ fill: chartTheme.muted, fontSize: 11 }}
                stroke={chartTheme.border}
                width={90}
              />
            </>
          ) : (
            <>
              <XAxis
                type="category"
                dataKey="label"
                tick={{ fill: chartTheme.muted, fontSize: 11 }}
                stroke={chartTheme.border}
                interval={0}
                minTickGap={4}
              />
              <YAxis type="number" tick={{ fill: chartTheme.muted, fontSize: 11 }} stroke={chartTheme.border} width={40} />
            </>
          )}
          <Tooltip
            content={<ChartTooltip unit={model.unit} />}
            cursor={{ fill: chartTheme.surfaceMuted }}
          />
          <Bar dataKey="value" name={model.axisLabel ?? 'Value'} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} isAnimationActive={false}>
            {rows.map((row) => (
              <Cell key={row.label} fill={row.color} />
            ))}
          </Bar>
        </RBarChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}

export const BarChart = memo(BarChartComponent)
