'use client'

import { memo, useMemo } from 'react'

import type { HeatmapSeries } from '@/lib/visualization'

import { ChartEmpty, ChartLoading, chartStateFor } from './chart-shared'
import { chartTheme } from './theme'
import type { VisualizationDisplayProps } from './types'

export interface HeatmapCalendarProps extends VisualizationDisplayProps {
  model: HeatmapSeries
}

function cellBackground(intensity: number): string {
  const pct = Math.round(Math.min(1, Math.max(0, intensity)) * 100)
  if (pct <= 0) {
    return chartTheme.surfaceMuted
  }
  return `color-mix(in srgb, var(--accent) ${pct}%, var(--surface-muted))`
}

function HeatmapCalendarComponent({ model, loading, compact, ...rest }: HeatmapCalendarProps) {
  const cellMap = useMemo(() => {
    const map = new Map<string, (typeof model.cells)[number]>()
    for (const cell of model.cells) {
      map.set(`${cell.x}__${cell.y}`, cell)
    }
    return map
  }, [model])

  const state = chartStateFor({ loading }, model.empty === true || model.cells.length === 0)

  if (state === 'loading') {
    return <ChartLoading height={compact ? 120 : 160} compact={compact} />
  }
  if (state === 'empty') {
    return <ChartEmpty height={compact ? 120 : 160} compact={compact} message="No activity logged yet" />
  }

  const cellSize = compact ? 11 : 14
  const gap = 3
  const ariaLabel = `${model.title}: consistency calendar over ${model.xLabels.length} weeks, peak ${model.maxValue} per day`

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      style={{ display: 'grid', gap: compact ? 6 : 8, ...rest.style }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `auto repeat(${model.xLabels.length}, ${cellSize}px)`,
          gap,
          alignItems: 'center',
          overflowX: 'auto',
        }}
      >
        {model.yLabels.map((weekday) => (
          <FragmentRow
            key={weekday}
            weekday={weekday}
            weeks={model.xLabels}
            cellMap={cellMap}
            cellSize={cellSize}
            compact={compact}
          />
        ))}
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: compact ? 4 : 6,
          fontSize: compact ? 10 : 11,
          color: chartTheme.muted,
        }}
      >
        <span>Less</span>
        {[0, 0.25, 0.5, 0.75, 1].map((step) => (
          <span
            key={step}
            aria-hidden
            style={{
              width: cellSize,
              height: cellSize,
              borderRadius: 3,
              border: `1px solid ${chartTheme.border}`,
              background: cellBackground(step),
            }}
          />
        ))}
        <span>More</span>
      </div>
    </div>
  )
}

function FragmentRow({
  weekday,
  weeks,
  cellMap,
  cellSize,
  compact,
}: {
  weekday: string
  weeks: string[]
  cellMap: Map<string, { value: number; intensity: number; label?: string }>
  cellSize: number
  compact?: boolean
}) {
  return (
    <>
      <span
        style={{
          fontSize: compact ? 9 : 10,
          color: chartTheme.muted,
          paddingRight: 4,
          textAlign: 'right',
        }}
      >
        {weekday}
      </span>
      {weeks.map((week) => {
        const cell = cellMap.get(`${week}__${weekday}`)
        const value = cell?.value ?? 0
        const title = `${cell?.label ?? `${week} ${weekday}`}: ${value}`
        return (
          <span
            key={`${week}__${weekday}`}
            title={title}
            aria-label={title}
            style={{
              width: cellSize,
              height: cellSize,
              borderRadius: 3,
              border: `1px solid ${chartTheme.border}`,
              background: cellBackground(cell?.intensity ?? 0),
            }}
          />
        )
      })}
    </>
  )
}

export const HeatmapCalendar = memo(HeatmapCalendarComponent)
