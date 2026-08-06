'use client'

import type { CSSProperties, ReactNode } from 'react'

import type { VisualizationTrend } from '@/lib/visualization'

import { chartTheme, trendColor, trendGlyph } from './theme'
import { resolveChartHeight, type VisualizationDisplayProps } from './types'

/** Loading skeleton sized to the chart body. */
export function ChartLoading({
  height,
  compact,
  label = 'Loading chart…',
}: {
  height?: number
  compact?: boolean
  label?: string
}) {
  const resolved = resolveChartHeight({ height, compact })
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        height: resolved,
        borderRadius: 8,
        background:
          'linear-gradient(90deg, var(--surface-muted) 25%, var(--border) 37%, var(--surface-muted) 63%)',
        backgroundSize: '400% 100%',
        animation: 'habitsync-shimmer 1.2s ease-in-out infinite',
      }}
    >
      <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
        {label}
      </span>
    </div>
  )
}

/** Empty / no-data state shown in place of a chart body. */
export function ChartEmpty({
  height,
  compact,
  message = 'Not enough data yet',
  hint,
}: {
  height?: number
  compact?: boolean
  message?: string
  hint?: string
}) {
  const resolved = resolveChartHeight({ height, compact })
  return (
    <div
      role="note"
      style={{
        height: resolved,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        textAlign: 'center',
        border: `1px dashed ${chartTheme.border}`,
        borderRadius: 8,
        color: chartTheme.muted,
        padding: 16,
      }}
    >
      <span aria-hidden style={{ fontSize: 18, opacity: 0.7 }}>
        ▢
      </span>
      <span style={{ fontSize: 13, fontWeight: 600 }}>{message}</span>
      {hint && <span style={{ fontSize: 12 }}>{hint}</span>}
    </div>
  )
}

/**
 * Frame that gives a chart body a fixed height and an accessible summary.
 * `role="img"` + `aria-label` ensures the chart is understandable to screen
 * readers without relying on the SVG internals.
 */
export function ChartFrame({
  ariaLabel,
  height,
  compact,
  children,
  style,
}: {
  ariaLabel: string
  height?: number
  compact?: boolean
  children: ReactNode
  style?: CSSProperties
}) {
  const resolved = resolveChartHeight({ height, compact })
  return (
    <div
      role="img"
      aria-label={ariaLabel}
      style={{ width: '100%', height: resolved, ...style }}
    >
      {children}
    </div>
  )
}

/** Decide which state (loading / empty / content) a component should render. */
export function chartStateFor(
  props: Pick<VisualizationDisplayProps, 'loading'>,
  isEmpty: boolean
): 'loading' | 'empty' | 'content' {
  if (props.loading) {
    return 'loading'
  }
  if (isEmpty) {
    return 'empty'
  }
  return 'content'
}

type TooltipRow = { name?: string; value?: number | string; color?: string }

/**
 * Shared Recharts tooltip. Dark-surface, readable, and lists series with a
 * color swatch AND the series name (color is never the only signal).
 */
export function ChartTooltip({
  active,
  label,
  payload,
  unit,
}: {
  active?: boolean
  label?: string | number
  payload?: TooltipRow[]
  unit?: string | null
}) {
  if (!active || !payload || payload.length === 0) {
    return null
  }
  return (
    <div
      style={{
        background: 'var(--surface)',
        border: `1px solid ${chartTheme.border}`,
        borderRadius: 8,
        padding: '8px 10px',
        fontSize: 12,
        color: chartTheme.foreground,
        boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
      }}
    >
      {label !== undefined && (
        <div style={{ fontWeight: 700, marginBottom: 4 }}>{String(label)}</div>
      )}
      {payload.map((row, index) => (
        <div
          key={`${row.name ?? index}`}
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <span
            aria-hidden
            style={{
              width: 8,
              height: 8,
              borderRadius: 2,
              background: row.color ?? chartTheme.accent,
              flexShrink: 0,
            }}
          />
          {row.name && <span style={{ color: chartTheme.muted }}>{row.name}:</span>}
          <span style={{ fontWeight: 600 }}>
            {typeof row.value === 'number' ? formatNumber(row.value) : row.value}
            {unit ? ` ${unit}` : ''}
          </span>
        </div>
      ))}
    </div>
  )
}

/**
 * Responsive grid of compact metric chips. Auto-fits columns so labels/values
 * stay readable instead of wrapping one word per line in a narrow card.
 */
export function MetricChipGrid({
  children,
  minWidth = 132,
  style,
}: {
  children: ReactNode
  minWidth?: number
  style?: CSSProperties
}) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(auto-fill, minmax(${minWidth}px, 1fr))`,
        gap: 10,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/**
 * A single label/value metric chip. Shared by snapshot-style cards
 * (Current Health, Readiness) so their supporting metrics look identical.
 */
export function MetricChip({
  label,
  value,
  trend,
  detail,
}: {
  label: string
  value: string
  trend?: VisualizationTrend
  detail?: string
}) {
  return (
    <div
      style={{
        border: `1px solid ${chartTheme.border}`,
        borderRadius: 8,
        padding: '8px 10px',
        background: chartTheme.surfaceMuted,
        minWidth: 0,
      }}
    >
      <div style={{ fontSize: 11, color: chartTheme.muted, lineHeight: 1.3 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
        <span style={{ fontSize: 16, fontWeight: 700, overflowWrap: 'anywhere' }}>
          {value || '—'}
        </span>
        {trend && trend !== 'unknown' && (
          <span
            title={`Trend: ${trend}`}
            style={{ fontSize: 13, fontWeight: 700, color: trendColor(trend) }}
          >
            {trendGlyph(trend)}
          </span>
        )}
      </div>
      {detail && (
        <div style={{ fontSize: 11, color: chartTheme.muted, marginTop: 2 }}>{detail}</div>
      )}
    </div>
  )
}

/** Compact number formatting for tooltips/labels (display only). */
export function formatNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return '—'
  }
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
}
