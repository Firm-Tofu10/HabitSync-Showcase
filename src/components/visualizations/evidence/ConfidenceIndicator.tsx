'use client'

import type { VisualizationConfidence } from '@/lib/visualization'

import { chartTheme } from '../theme'

const TONE: Record<VisualizationConfidence, string> = {
  high: chartTheme.positive,
  medium: chartTheme.warning,
  low: chartTheme.muted,
}

/**
 * Accessible confidence badge: a colored dot plus an explicit text label, so
 * meaning never relies on color alone.
 */
export function ConfidenceIndicator({
  confidence,
  showLabel = true,
}: {
  confidence: VisualizationConfidence
  showLabel?: boolean
}) {
  const color = TONE[confidence]
  return (
    <span
      role="img"
      aria-label={`Confidence: ${confidence}`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 11,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: 0.4,
        color,
        border: `1px solid ${color}`,
        borderRadius: 999,
        padding: '2px 8px',
        whiteSpace: 'nowrap',
      }}
    >
      <span aria-hidden style={{ width: 7, height: 7, borderRadius: '50%', background: color }} />
      {showLabel && `${confidence} confidence`}
    </span>
  )
}
