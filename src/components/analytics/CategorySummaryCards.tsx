'use client'

import type { CategoryTrendGroup } from '@/lib/analytics/types'
import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  formatTrendDirection,
  getTrendDirectionColor,
} from '@/lib/analytics/trends'

type CategorySummaryCardsProps = {
  groups: CategoryTrendGroup[]
}

export function CategorySummaryCards({ groups }: CategorySummaryCardsProps) {
  const visibleGroups = groups.filter((group) =>
    isDisplayableScenarioCategory(group.category)
  )

  if (visibleGroups.length === 0) {
    return null
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 10,
      }}
    >
      {visibleGroups.map((group) => (
        <div
          key={group.category}
          style={{
            padding: '12px 14px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            minWidth: 180,
            flex: '1 1 180px',
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: getScenarioCategoryColor(group.category),
              marginBottom: 8,
            }}
          >
            {formatScenarioCategoryLabel(group.category)}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)', lineHeight: 1.5 }}>
            <div>Scenarios: {group.scenarioCount}</div>
            <div>Sessions: {group.sessionSampleCount}</div>
            {group.lastSessionDate && <div>Last played: {group.lastSessionDate}</div>}
            <div
              style={{
                marginTop: 6,
                color: getTrendDirectionColor(group.trendStatus),
                fontWeight: 600,
              }}
            >
              Trend: {formatTrendDirection(group.trendStatus)}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}
