'use client'

import { chartTheme, trendColor, trendGlyph } from '../theme'
import type { EvidenceMetric } from './evidence-types'

/** One label/value row inside an evidence section, with an optional trend cue. */
export function EvidenceMetricRow({ metric }: { metric: EvidenceMetric }) {
  const hasTrend = metric.trend && metric.trend !== 'unknown'
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: 12,
        fontSize: 13,
        padding: '3px 0',
      }}
    >
      <span style={{ color: chartTheme.muted }}>{metric.label}</span>
      <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, fontWeight: 600 }}>
        {metric.hint && (
          <span style={{ fontWeight: 400, fontSize: 12, color: chartTheme.muted }}>
            {metric.hint}
          </span>
        )}
        <span>{metric.value}</span>
        {hasTrend && (
          <span aria-hidden style={{ color: trendColor(metric.trend) }}>
            {trendGlyph(metric.trend)}
          </span>
        )}
      </span>
    </div>
  )
}
