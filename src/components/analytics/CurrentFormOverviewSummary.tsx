'use client'

import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  formatFormStatus,
  formatPercentOfRecentPeak,
  type CurrentFormOverviewItem,
} from '@/lib/analytics/current-form'
import {
  formatTrendDirection,
  getTrendDirectionColor,
} from '@/lib/analytics/trends'

type CurrentFormOverviewSummaryProps = {
  items: CurrentFormOverviewItem[]
}

export function CurrentFormOverviewSummary({
  items,
}: CurrentFormOverviewSummaryProps) {
  const visibleItems = items.filter((item) => isDisplayableScenarioCategory(item.category))

  if (visibleItems.length === 0) {
    return (
      <p style={{ fontSize: 14, color: 'var(--muted-foreground)', margin: 0 }}>
        Import sessions to see current form summary.
      </p>
    )
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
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
          }}
        >
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              color: getScenarioCategoryColor(item.category),
              marginBottom: 6,
            }}
          >
            {formatScenarioCategoryLabel(item.category)}
          </div>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 4 }}>
            {formatPercentOfRecentPeak(item.percentOfRecentPeak)}
          </div>
          <div
            style={{
              fontSize: 12,
              color: getTrendDirectionColor(
                item.trendDirection ?? 'insufficient_data'
              ),
            }}
          >
            {formatTrendDirection(item.trendDirection ?? 'insufficient_data')}
          </div>
          {item.formStatus && (
            <div
              style={{
                fontSize: 12,
                color: 'var(--muted-foreground)',
                marginTop: 4,
              }}
            >
              {formatFormStatus(item.formStatus)}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
