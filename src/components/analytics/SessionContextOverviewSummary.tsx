'use client'

import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  formatNumber,
  formatPercent,
  type SessionContextOverviewItem,
} from '@/lib/analytics/session-context'

type SessionContextOverviewSummaryProps = {
  items: SessionContextOverviewItem[]
}

export function SessionContextOverviewSummary({
  items,
}: SessionContextOverviewSummaryProps) {
  const visibleItems = items.filter((item) => isDisplayableScenarioCategory(item.category))

  if (visibleItems.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        Import sessions with timestamps to see session context signals.
      </p>
    )
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
        gap: 12,
      }}
    >
      {visibleItems.map((item) => (
        <div
          key={item.category}
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface-muted)',
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          <div
            style={{
              fontWeight: 700,
              marginBottom: 6,
              color: getScenarioCategoryColor(item.category),
            }}
          >
            {formatScenarioCategoryLabel(item.category)}
          </div>
          <div>
            <strong>Blocks:</strong> {item.blocks}
          </div>
          <div>
            <strong>Warm-up:</strong> {formatPercent(item.warmupPercentage)}
          </div>
          <div>
            <strong>Fatigue:</strong> {formatPercent(item.fatigueRate)}
          </div>
          <div>
            <strong>Consistency (std dev):</strong> {formatNumber(item.consistencyStdDev)}
          </div>
        </div>
      ))}
    </div>
  )
}
