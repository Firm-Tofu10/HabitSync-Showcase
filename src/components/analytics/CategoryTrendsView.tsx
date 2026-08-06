'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { CategorySummaryCards } from '@/components/analytics/CategorySummaryCards'
import {
  formatScenarioCategoryLabel,
  getScenarioCategoryColor,
  isDisplayableScenarioCategory,
} from '@/lib/analytics/classification'
import {
  groupCategoryTrendSummaries,
} from '@/lib/analytics/category-trends'
import type { CategoryTrendGroup, CategoryTrendSummary } from '@/lib/analytics/types'
import {
  formatTrendChange,
  formatTrendDirection,
  formatTrendNumber,
  getTrendDirectionColor,
} from '@/lib/analytics/trends'

type CategoryTrendsViewProps = {
  summaries: CategoryTrendSummary[]
}

const collapseButtonStyle: CSSProperties = {
  padding: '4px 10px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--surface-muted)',
  color: 'var(--foreground)',
  cursor: 'pointer',
  fontSize: 12,
  fontWeight: 600,
}

function CategoryTrendSection({
  group,
  expanded,
  onToggle,
}: {
  group: CategoryTrendGroup
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <li
      style={{
        marginBottom: 12,
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--surface)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '10px 12px',
          padding: '12px 16px',
          background: 'var(--surface-muted)',
          borderBottom: expanded ? '1px solid var(--border)' : 'none',
        }}
      >
        <button
          type="button"
          aria-expanded={expanded}
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${formatScenarioCategoryLabel(group.category)} trends`}
          onClick={onToggle}
          style={collapseButtonStyle}
        >
          {expanded ? '▼' : '▶'}
        </button>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div
            style={{
              fontSize: 15,
              fontWeight: 700,
              color: getScenarioCategoryColor(group.category),
              marginBottom: 4,
            }}
          >
            {formatScenarioCategoryLabel(group.category)}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
            {group.scenarioCount}{' '}
            {group.scenarioCount === 1 ? 'scenario' : 'scenarios'}
            {' · '}
            {group.sessionSampleCount}{' '}
            {group.sessionSampleCount === 1 ? 'session' : 'sessions'}
            {group.lastSessionDate && (
              <>
                {' · '}
                Last played {group.lastSessionDate}
              </>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 13,
            }}
          >
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--muted-foreground)' }}>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Metric
                </th>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Latest
                </th>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Last 5 Avg
                </th>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Previous 5 Avg
                </th>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Change
                </th>
                <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                  Trend
                </th>
              </tr>
            </thead>
            <tbody>
              {group.trends.map((summary) => (
                <tr key={`${summary.category}-${summary.metricId}`}>
                  <td style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
                    <strong>{summary.metricName}</strong>
                  </td>
                  <td style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
                    {formatTrendNumber(summary.latestValue, summary.unit)}
                  </td>
                  <td style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
                    {formatTrendNumber(summary.lastFiveAverage, summary.unit)}
                  </td>
                  <td style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
                    {formatTrendNumber(summary.previousFiveAverage, summary.unit)}
                  </td>
                  <td style={{ padding: '10px', borderBottom: '1px solid var(--border)' }}>
                    {formatTrendChange(summary)}
                  </td>
                  <td
                    style={{
                      padding: '10px',
                      borderBottom: '1px solid var(--border)',
                      color: getTrendDirectionColor(summary.trendDirection),
                      fontWeight: 600,
                    }}
                  >
                    {formatTrendDirection(summary.trendDirection)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  )
}

export function CategoryTrendsView({ summaries }: CategoryTrendsViewProps) {
  const groups = useMemo(
    () =>
      groupCategoryTrendSummaries(summaries).filter((group) =>
        isDisplayableScenarioCategory(group.category)
      ),
    [summaries]
  )
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    () => new Set()
  )

  const toggleCategory = (category: string) => {
    setExpandedCategories((current) => {
      const next = new Set(current)
      if (next.has(category)) {
        next.delete(category)
      } else {
        next.add(category)
      }
      return next
    })
  }

  if (groups.length === 0) {
    return null
  }

  return (
    <div>
      {groups.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <CategorySummaryCards groups={groups} />
        </div>
      )}

      <ul
        style={{
          margin: 0,
          padding: 0,
          listStyle: 'none',
        }}
      >
        {groups.map((group) => (
          <CategoryTrendSection
            key={group.category}
            group={group}
            expanded={expandedCategories.has(group.category)}
            onToggle={() => toggleCategory(group.category)}
          />
        ))}
      </ul>
    </div>
  )
}
