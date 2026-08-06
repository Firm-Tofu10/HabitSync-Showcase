'use client'

import { memo, useMemo } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'

import type { BarSeries, DistributionSeries } from '@/lib/visualization'

import { ChartEmpty, ChartFrame, ChartLoading, ChartTooltip, chartStateFor } from './chart-shared'
import { chartTheme, colorForCategory } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface DonutChartProps extends VisualizationDisplayProps {
  model: DistributionSeries | BarSeries
}

type Slice = { label: string; value: number; color: string }

function toSlices(model: DistributionSeries | BarSeries): Slice[] {
  if (model.kind === 'distribution_series') {
    return model.bins.map((bin, index) => ({
      label: bin.label,
      value: bin.count,
      color: colorForCategory(undefined, index),
    }))
  }
  return model.bars.map((bar, index) => ({
    label: bar.label,
    value: bar.value,
    color: colorForCategory(bar.categoryId, index),
  }))
}

function DonutChartComponent({ model, loading, compact, height, ...rest }: DonutChartProps) {
  const slices = useMemo(() => toSlices(model), [model])
  const total = useMemo(() => slices.reduce((acc, slice) => acc + slice.value, 0), [slices])
  const state = chartStateFor({ loading }, model.empty === true || total <= 0)

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={height} compact={compact} />
  }

  const ariaLabel = `${model.title}: donut chart of ${slices.length} segments totaling ${total}`

  return (
    <ChartFrame ariaLabel={ariaLabel} height={height} compact={compact} {...rest}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, height: '100%' }}>
        <div style={{ flex: '0 0 55%', height: '100%', minWidth: 0 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="value"
                nameKey="label"
                innerRadius="58%"
                outerRadius="85%"
                paddingAngle={1}
                stroke={chartTheme.surface}
                isAnimationActive={false}
              >
                {slices.map((slice) => (
                  <Cell key={slice.label} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip unit={model.unit} />} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        {/* Text legend — ensures the chart is understandable without color. */}
        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'grid',
            gap: 6,
            fontSize: 12,
            flex: 1,
            minWidth: 0,
          }}
        >
          {slices.map((slice) => (
            <li key={slice.label} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                aria-hidden
                style={{ width: 10, height: 10, borderRadius: 3, background: slice.color, flexShrink: 0 }}
              />
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {slice.label}
              </span>
              <span style={{ color: chartTheme.muted, fontWeight: 600 }}>
                {total > 0 ? Math.round((slice.value / total) * 100) : 0}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  )
}

export const DonutChart = memo(DonutChartComponent)
