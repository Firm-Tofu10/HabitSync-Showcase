'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { LogSessionRow } from '@/components/logs/LogSessionRow'
import { ScenarioCategoryBadge } from '@/components/analytics/ScenarioCategoryBadge'
import type { LogDisplayRecord } from '@/lib/analytics/types'
import {
  groupLogsIntoScenarioHierarchy,
  type SessionHistoryScenarioGroup,
} from '@/lib/analytics/log-history-grouping'

export type SessionHistoryViewMode = 'by-scenario' | 'recent-activity'

type SessionHistoryViewProps = {
  logs: LogDisplayRecord[]
  viewMode: SessionHistoryViewMode
  onViewModeChange: (mode: SessionHistoryViewMode) => void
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

const viewModeButtonStyle = (active: boolean): CSSProperties => ({
  padding: '8px 14px',
  borderRadius: 6,
  border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
  background: active ? 'var(--accent)' : 'var(--surface-muted)',
  color: active ? '#ffffff' : 'var(--foreground)',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 600,
})

function ExpandToggle({
  expanded,
  onClick,
  label,
}: {
  expanded: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      aria-label={label}
      onClick={onClick}
      style={collapseButtonStyle}
    >
      {expanded ? '▼' : '▶'}
    </button>
  )
}

function ScenarioSection({
  group,
  expandedScenarios,
  expandedMonths,
  expandedDays,
  onToggleScenario,
  onToggleMonth,
  onToggleDay,
}: {
  group: SessionHistoryScenarioGroup
  expandedScenarios: Set<string>
  expandedMonths: Set<string>
  expandedDays: Set<string>
  onToggleScenario: (key: string) => void
  onToggleMonth: (key: string) => void
  onToggleDay: (key: string) => void
}) {
  const scenarioExpanded = expandedScenarios.has(group.groupKey)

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
          padding: '14px 16px',
          background: 'var(--surface-muted)',
          borderBottom: scenarioExpanded ? '1px solid var(--border)' : 'none',
        }}
      >
        <ExpandToggle
          expanded={scenarioExpanded}
          onClick={() => onToggleScenario(group.groupKey)}
          label={`${scenarioExpanded ? 'Collapse' : 'Expand'} ${group.scenarioName}`}
        />
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--foreground)',
              marginBottom: 4,
            }}
          >
            <ScenarioCategoryBadge
              scenarioId={group.scenarioId ?? group.groupKey}
              scenarioName={group.scenarioName}
            />
            {group.scenarioName}
          </div>
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
            {group.sessionCount} {group.sessionCount === 1 ? 'session' : 'sessions'}
            {' · '}
            Last played {group.lastPlayedLabel}
          </div>
        </div>
      </div>

      {scenarioExpanded && (
        <ul
          style={{
            margin: 0,
            padding: '12px 16px 16px',
            listStyle: 'none',
          }}
        >
          {group.months.map((month) => {
            const monthKey = `month:${group.groupKey}:${month.monthKey}`
            const monthExpanded = expandedMonths.has(monthKey)

            return (
              <li
                key={monthKey}
                style={{
                  marginBottom: 10,
                  borderRadius: 6,
                  border: '1px solid var(--border)',
                  background: 'var(--surface)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                  }}
                >
                  <ExpandToggle
                    expanded={monthExpanded}
                    onClick={() => onToggleMonth(monthKey)}
                    label={`${monthExpanded ? 'Collapse' : 'Expand'} ${month.label}`}
                  />
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>
                    {month.label} ({month.sessionCount})
                  </div>
                </div>

                {monthExpanded && (
                  <ul
                    style={{
                      margin: 0,
                      padding: '0 12px 12px 36px',
                      listStyle: 'none',
                    }}
                  >
                    {month.days.map((day) => {
                      const dayKey = `day:${group.groupKey}:${month.monthKey}:${day.dayKey}`
                      const dayExpanded = expandedDays.has(dayKey)

                      return (
                        <li
                          key={dayKey}
                          style={{
                            marginTop: 8,
                            borderRadius: 6,
                            border: '1px solid var(--border)',
                            background: 'var(--surface-muted)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              padding: '8px 10px',
                            }}
                          >
                            <ExpandToggle
                              expanded={dayExpanded}
                              onClick={() => onToggleDay(dayKey)}
                              label={`${dayExpanded ? 'Collapse' : 'Expand'} ${day.label}`}
                            />
                            <div
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: 'var(--foreground)',
                              }}
                            >
                              {day.label} ({day.sessionCount}{' '}
                              {day.sessionCount === 1 ? 'session' : 'sessions'})
                            </div>
                          </div>

                          {dayExpanded && (
                            <ul
                              style={{
                                margin: 0,
                                padding: '0 10px 10px',
                                listStyle: 'none',
                              }}
                            >
                              {day.sessions.map((session) => (
                                <LogSessionRow key={session.logId} log={session} />
                              ))}
                            </ul>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </li>
  )
}

export function SessionHistoryView({
  logs,
  viewMode,
  onViewModeChange,
}: SessionHistoryViewProps) {
  const scenarioGroups = useMemo(
    () => groupLogsIntoScenarioHierarchy(logs),
    [logs]
  )

  const [expandedScenarios, setExpandedScenarios] = useState<Set<string>>(
    () => new Set()
  )
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(
    () => new Set()
  )
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set())

  const toggleSetMembership = (
    setter: (value: Set<string> | ((current: Set<string>) => Set<string>)) => void,
    key: string
  ) => {
    setter((current) => {
      const next = new Set(current)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--muted-foreground)' }}>
          View mode
        </span>
        <button
          type="button"
          style={viewModeButtonStyle(viewMode === 'by-scenario')}
          onClick={() => onViewModeChange('by-scenario')}
        >
          By Scenario
        </button>
        <button
          type="button"
          style={viewModeButtonStyle(viewMode === 'recent-activity')}
          onClick={() => onViewModeChange('recent-activity')}
        >
          Recent Activity
        </button>
      </div>

      {viewMode === 'recent-activity' && (
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
          }}
        >
          {logs.map((log) => (
            <LogSessionRow key={log.logId} log={log} />
          ))}
        </ul>
      )}

      {viewMode === 'by-scenario' && (
        <ul
          style={{
            margin: 0,
            padding: 0,
            listStyle: 'none',
          }}
        >
          {scenarioGroups.map((group) => (
            <ScenarioSection
              key={group.groupKey}
              group={group}
              expandedScenarios={expandedScenarios}
              expandedMonths={expandedMonths}
              expandedDays={expandedDays}
              onToggleScenario={(key) => toggleSetMembership(setExpandedScenarios, key)}
              onToggleMonth={(key) => toggleSetMembership(setExpandedMonths, key)}
              onToggleDay={(key) => toggleSetMembership(setExpandedDays, key)}
            />
          ))}
        </ul>
      )}
    </>
  )
}
