'use client'

import { useState, type CSSProperties } from 'react'

import { ScenarioCategoryBadge } from '@/components/analytics/ScenarioCategoryBadge'
import { formatPersonalBestValue } from '@/lib/analytics/personal-best'
import type { ScenarioPersonalBestGroup } from '@/lib/analytics/types'

type ScenarioPersonalBestsViewProps = {
  groups: ScenarioPersonalBestGroup[]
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

function ScenarioPersonalBestSection({
  group,
  expanded,
  onToggle,
}: {
  group: ScenarioPersonalBestGroup
  expanded: boolean
  onToggle: () => void
}) {
  const metricCount = group.bests.length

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
          aria-label={`${expanded ? 'Collapse' : 'Expand'} ${group.scenarioName} personal bests`}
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
            {metricCount} {metricCount === 1 ? 'metric' : 'metrics'}
          </div>
        </div>
      </div>

      {expanded && (
        <ul
          style={{
            margin: 0,
            padding: '12px 16px',
            listStyle: 'none',
            fontSize: 14,
          }}
        >
          {group.bests.map((best) => (
            <li
              key={`${group.scenarioId}-${best.metricId}`}
              style={{
                padding: '8px 10px',
                marginBottom: 6,
                borderRadius: 6,
                background: 'var(--surface-muted)',
                border: '1px solid var(--border)',
              }}
            >
              <strong>{best.metricName}</strong>
              {' — '}
              {formatPersonalBestValue(best)}
              {' — '}
              {best.date}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

export function ScenarioPersonalBestsView({
  groups,
}: ScenarioPersonalBestsViewProps) {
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
        <ScenarioPersonalBestSection
          key={group.scenarioId}
          group={group}
          expanded={expandedScenarios.has(group.scenarioId)}
          onToggle={() => toggleScenario(group.scenarioId)}
        />
      ))}
    </ul>
  )
}
