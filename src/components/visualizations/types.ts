import type { CSSProperties } from 'react'

/**
 * Shared display options every visualization component accepts.
 * These control presentation only — never data.
 */
export interface VisualizationDisplayProps {
  /** Render a loading skeleton instead of the chart. */
  loading?: boolean
  /** Denser layout for small tiles / previews. */
  compact?: boolean
  /** Stretch to fill the available width. */
  fullWidth?: boolean
  /** Explicit chart body height in px (defaults per component / compact). */
  height?: number
  className?: string
  style?: CSSProperties
}

/** Default chart body heights. */
export function resolveChartHeight(
  props: Pick<VisualizationDisplayProps, 'height' | 'compact'>,
  fallback = 240
): number {
  if (typeof props.height === 'number') {
    return props.height
  }
  return props.compact ? Math.round(fallback * 0.66) : fallback
}
