'use client'

import { memo } from 'react'
import { PolarAngleAxis, RadialBar, RadialBarChart, ResponsiveContainer } from 'recharts'

import { ChartFrame, ChartLoading, formatNumber } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface GaugeChartProps extends VisualizationDisplayProps {
  value: number
  min?: number
  max?: number
  /** Large center label (defaults to the numeric value). */
  valueLabel?: string
  /** Small caption under the value. */
  caption?: string
  color?: string
  ariaLabel?: string
}

function GaugeChartComponent({
  value,
  min = 0,
  max = 100,
  valueLabel,
  caption,
  color = chartTheme.accent,
  ariaLabel,
  loading,
  compact,
  height,
  ...rest
}: GaugeChartProps) {
  if (loading) {
    return <ChartLoading height={height} compact={compact} />
  }

  const clamped = Math.min(max, Math.max(min, value))
  const data = [{ name: 'value', value: clamped, fill: color }]
  const label = ariaLabel ?? `Gauge showing ${formatNumber(clamped)} of ${max}`

  return (
    <ChartFrame ariaLabel={label} height={height ?? (compact ? 140 : 180)} {...rest}>
      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadialBarChart
            data={data}
            startAngle={210}
            endAngle={-30}
            innerRadius="70%"
            outerRadius="100%"
            barSize={14}
          >
            <PolarAngleAxis type="number" domain={[min, max]} tick={false} axisLine={false} />
            <RadialBar
              dataKey="value"
              cornerRadius={8}
              background={{ fill: chartTheme.surfaceMuted }}
              isAnimationActive={false}
            />
          </RadialBarChart>
        </ResponsiveContainer>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <span style={{ fontSize: compact ? 22 : 28, fontWeight: 800, lineHeight: 1 }}>
            {valueLabel ?? formatNumber(clamped)}
          </span>
          {caption && (
            <span style={{ fontSize: 12, color: chartTheme.muted, marginTop: 4 }}>{caption}</span>
          )}
        </div>
      </div>
    </ChartFrame>
  )
}

export const GaugeChart = memo(GaugeChartComponent)
