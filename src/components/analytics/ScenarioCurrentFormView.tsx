'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { ScenarioCategoryBadge } from '@/components/analytics/ScenarioCategoryBadge'
import {
  formatFormStatus,
  formatGapPercent,
  formatPerformanceValue,
  groupScenarioPerformanceRecords,
  type PerformanceRecord,
  type PerformanceRecordGroup,
} from '@/lib/analytics/current-form'
import {
  formatTrendDirection,
  getTrendDirectionColor,
} from '@/lib/analytics/trends'

type ScenarioCurrentFormViewProps = {
  records: PerformanceRecord[]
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

const cellStyle: CSSProperties = {
  padding: '8px 10px',
  fontSize: 13,
  borderBottom: '1px solid var(--border)',
}

function ScenarioFormSection({
  group,
  expanded,
  onToggle,
}: {
  group: PerformanceRecordGroup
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
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${group.scopeName} current form`}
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
              scenarioId={group.scopeId}
              scenarioName={group.scopeName}
            />
            {group.scopeName}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
            {group.records.length} metric
            {group.records.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      {expanded && (
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              minWidth: 560,
            }}
          >
            <thead>
              <tr style={{ background: 'var(--surface-muted)' }}>
                <th style={{ ...cellStyle, textAlign: 'left' }}>Metric</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Current Form</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Recent Record</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Career Record</th>
                <th style={{ ...cellStyle, textAlign: 'right' }}>Gap</th>
                <th style={{ ...cellStyle, textAlign: 'left' }}>Trend</th>
                <th style={{ ...cellStyle, textAlign: 'left' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {group.records.map((record) => (
                <tr key={record.metricId}>
                  <td style={cellStyle}>{record.metricName}</td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {formatPerformanceValue(record.currentForm, record.unit)}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {formatPerformanceValue(record.recentBest, record.unit)}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {formatPerformanceValue(record.careerBest, record.unit)}
                  </td>
                  <td style={{ ...cellStyle, textAlign: 'right' }}>
                    {formatGapPercent(record.gapVsRecentPercent)}
                  </td>
                  <td
                    style={{
                      ...cellStyle,
                      color: getTrendDirectionColor(
                        record.trendDirection ?? 'insufficient_data'
                      ),
                    }}
                  >
                    {formatTrendDirection(
                      record.trendDirection ?? 'insufficient_data'
                    )}
                  </td>
                  <td style={cellStyle}>{formatFormStatus(record.formStatus)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  )
}

export function ScenarioCurrentFormView({
  records,
}: ScenarioCurrentFormViewProps) {
  const groups = useMemo(
    () => groupScenarioPerformanceRecords(records),
    [records]
  )
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

  const toggleGroup = (scopeId: string) => {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(scopeId)) {
        next.delete(scopeId)
      } else {
        next.add(scopeId)
      }
      return next
    })
  }

  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
      {groups.map((group) => (
        <ScenarioFormSection
          key={group.scopeId}
          group={group}
          expanded={expandedIds.has(group.scopeId)}
          onToggle={() => toggleGroup(group.scopeId)}
        />
      ))}
    </ul>
  )
}
