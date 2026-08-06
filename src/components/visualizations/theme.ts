import { getScenarioCategoryColor } from '@/lib/analytics/classification'
import type { ScenarioCategory } from '@/lib/analytics/classification'
import type { VisualizationTrend } from '@/lib/visualization'

/**
 * Chart theme tokens.
 *
 * Colors reference the app's CSS variables so charts inherit the existing
 * dark theme automatically. Accent colors are restrained and reuse tokens
 * already present in the application (see globals.css / classification colors).
 */
export const chartTheme = {
  foreground: 'var(--foreground)',
  muted: 'var(--muted-foreground)',
  border: 'var(--border)',
  grid: 'var(--border)',
  surface: 'var(--surface)',
  surfaceMuted: 'var(--surface-muted)',
  accent: 'var(--accent)',
  positive: 'var(--success-border)',
  warning: 'var(--warning-foreground)',
  negative: 'var(--error-foreground)',
} as const

/** Restrained categorical palette for multi-series / multi-slice charts. */
export const categoricalPalette: readonly string[] = [
  'var(--accent)',
  'var(--success-border)',
  '#8b5cf6',
  '#f59e0b',
  'var(--muted-foreground)',
  '#14b8a6',
]

/** Pick a stable color for a series index. */
export function paletteColor(index: number): string {
  return categoricalPalette[index % categoricalPalette.length]
}

/**
 * Resolve a color for a datum: prefer the analytics category color when a
 * category id is present, otherwise fall back to the palette by index.
 */
export function colorForCategory(
  categoryId: string | undefined,
  fallbackIndex: number
): string {
  if (categoryId) {
    return getScenarioCategoryColor(categoryId as ScenarioCategory)
  }
  return paletteColor(fallbackIndex)
}

/** Color that encodes a trend direction (used sparingly, always with a label). */
export function trendColor(trend: VisualizationTrend | undefined): string {
  switch (trend) {
    case 'up':
      return chartTheme.positive
    case 'down':
      return chartTheme.negative
    case 'flat':
      return chartTheme.muted
    default:
      return chartTheme.muted
  }
}

/** Arrow glyph for a trend direction (non-color accessibility cue). */
export function trendGlyph(trend: VisualizationTrend | undefined): string {
  switch (trend) {
    case 'up':
      return '↑'
    case 'down':
      return '↓'
    case 'flat':
      return '→'
    default:
      return '·'
  }
}
