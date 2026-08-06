'use client'

import { memo, useMemo } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart as RLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import type { TrendSeries } from '@/lib/visualization'

import {
  ChartEmpty,
  ChartFrame,
  ChartLoading,
  ChartTooltip,
  chartStateFor,
  formatNumber,
} from './chart-shared'
import { mergeTrendRows, shortDateTick, trendIsEmpty } from './chart-data'
import { chartTheme, paletteColor } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface LineChartProps extends VisualizationDisplayProps {
  model: TrendSeries
}

/** Display-only caption from already-built series points — no analytics recalculation. */
function summarizeTrendSeries(model: TrendSeries): string | null {
  const primary = model.lines[0]
  if (!primary) {
    return null
  }
  const samples = primary.points.filter(
    (point): point is { x: string; y: number; label?: string } =>
      typeof point.y === 'number' && Number.isFinite(point.y)
  )
  if (samples.length === 0) {
    return null
  }

  const unitSuffix = model.unit ? ` ${model.unit}` : ''
  const latest = samples[samples.length - 1]
  if (samples.length === 1) {
    return `Latest: ${formatNumber(latest.y)}${unitSuffix}`
  }

  const first = samples[0]
  if (model.lines.length > 1) {
    return `${samples.length} samples across ${model.lines.length} series · latest ${formatNumber(latest.y)}${unitSuffix}`
  }

  return `${samples.length} samples · ${formatNumber(first.y)}${unitSuffix} → ${formatNumber(latest.y)}${unitSuffix}`
}

function LineChartComponent({ model, loading, compact, height, ...rest }: LineChartProps) {
  const { rows, lineKeys } = useMemo(() => mergeTrendRows(model), [model])
  const caption = useMemo(() => summarizeTrendSeries(model), [model])
  const state = chartStateFor({ loading }, trendIsEmpty(model))

  if (state === 'loading') {
    return <ChartLoading height={height} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={height} compact={compact} />
  }

  const ariaLabel = `${model.title}: line chart with ${lineKeys.length} series over ${rows.length} points`
  // Compact (Overview Performance) gets denser chrome + a pre-chart caption.
  // Non-compact keeps the prior Analytics chart chrome unchanged.
  const margin = compact
    ? { top: 4, right: 8, bottom: 0, left: -12 }
    : { top: 8, right: 12, bottom: 4, left: -8 }
  const chartBody = (
    <ChartFrame ariaLabel={ariaLabel} height={height} compact={compact} {...(compact ? undefined : rest)}>
      <ResponsiveContainer width="100%" height="100%">
        <RLineChart data={rows} margin={margin}>
          <CartesianGrid
            stroke={chartTheme.grid}
            strokeDasharray={compact ? '2 4' : '3 3'}
            vertical={false}
          />
          <XAxis
            dataKey="x"
            tickFormatter={shortDateTick}
            tick={{ fill: chartTheme.muted, fontSize: compact ? 10 : 11 }}
            stroke={chartTheme.border}
            minTickGap={compact ? 20 : 16}
            tickLine={compact ? false : undefined}
          />
          <YAxis
            tick={{ fill: chartTheme.muted, fontSize: compact ? 10 : 11 }}
            stroke={chartTheme.border}
            width={compact ? 36 : 40}
            tickLine={compact ? false : undefined}
            axisLine={compact ? false : undefined}
          />
          <Tooltip
            content={<ChartTooltip unit={model.unit} />}
            cursor={{ stroke: chartTheme.border }}
          />
          {lineKeys.length > 1 && (
            <Legend
              wrapperStyle={{
                fontSize: compact ? 11 : 12,
                color: chartTheme.muted,
                ...(compact ? { paddingTop: 4 } : null),
              }}
            />
          )}
          {lineKeys.map((line, index) => (
            <Line
              key={line.id}
              type="monotone"
              dataKey={line.id}
              name={line.label}
              stroke={paletteColor(index)}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3 }}
              connectNulls
              isAnimationActive={false}
            />
          ))}
        </RLineChart>
      </ResponsiveContainer>
    </ChartFrame>
  )

  if (!compact || !caption) {
    return chartBody
  }

  return (
    <div style={{ display: 'grid', gap: 6, ...rest.style }}>
      <p
        style={{
          margin: 0,
          fontSize: 12,
          fontWeight: 600,
          color: chartTheme.foreground,
          lineHeight: 1.35,
        }}
      >
        {caption}
      </p>
      {chartBody}
    </div>
  )
}

export const LineChart = memo(LineChartComponent)
