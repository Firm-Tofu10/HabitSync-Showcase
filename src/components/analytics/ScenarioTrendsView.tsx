'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { ScenarioCategoryBadge } from '@/components/analytics/ScenarioCategoryBadge'
import type { ScenarioTrendGroup, TrendSummary } from '@/lib/analytics/types'
import {
  formatTrendChange,
  formatTrendDirection,
  formatTrendNumber,
  getTrendDirectionColor,
  groupScenarioTrendSummaries,
} from '@/lib/analytics/trends'

type ScenarioTrendsViewProps = {
  summaries: TrendSummary[]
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

function ScenarioTrendSection({
  group,
  expanded,
  onToggle,
}: {
  group: ScenarioTrendGroup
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
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${group.scenarioName} trends`}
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
              color: 'var(--foreground)',
              marginBottom: 4,
            }}
          >
            <ScenarioCategoryBadge
              scenarioId={group.scenarioId}
              scenarioName={group.scenarioName}
            />
            {group.scenarioName}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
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
                <tr key={`${summary.scenarioId}-${summary.metricId}`}>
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

export function ScenarioTrendsView({ summaries }: ScenarioTrendsViewProps) {
  const groups = useMemo(
    () => groupScenarioTrendSummaries(summaries),
    [summaries]
  )
  const [expandedScenarios, setExpandedScenarios] = useState<Set<string>>(
    () => new Set()
  )

  const toggleScenario = (scenarioId: string) => {
    setExpandedScenarios((current) => {
      const next = new Set(current)
      if (next.has(scenarioId)) {
        next.delete(scenarioId)
      } else {
        next.add(scenarioId)
      }
      return next
    })
  }

  return (
    <ul
      style={{
        margin: 0,
        padding: 0,
        listStyle: 'none',
      }}
    >
      {groups.map((group) => (
        <ScenarioTrendSection
          key={group.scenarioId}
          group={group}
          expanded={expandedScenarios.has(group.scenarioId)}
          onToggle={() => toggleScenario(group.scenarioId)}
        />
      ))}
    </ul>
  )
}
