'use client'

import { useMemo, useState, type CSSProperties } from 'react'

import { ScenarioCategoryBadge } from '@/components/analytics/ScenarioCategoryBadge'
import {
  formatNumber,
  formatPercent,
  type PracticeBlock,
} from '@/lib/analytics/session-context'

type PracticeBlockInsightsViewProps = {
  blocks: PracticeBlock[]
}

type ScenarioBlockGroup = {
  scenarioId: string
  scenarioName: string
  blocks: PracticeBlock[]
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

function groupBlocksByScenario(blocks: PracticeBlock[]): ScenarioBlockGroup[] {
  const grouped = new Map<string, ScenarioBlockGroup>()
  for (const block of blocks) {
    const existing = grouped.get(block.scenarioId)
    if (existing) {
      existing.blocks.push(block)
      continue
    }
    grouped.set(block.scenarioId, {
      scenarioId: block.scenarioId,
      scenarioName: block.scenarioName,
      blocks: [block],
    })
  }
  return Array.from(grouped.values()).sort((a, b) =>
    a.scenarioName.localeCompare(b.scenarioName)
  )
}

export function PracticeBlockInsightsView({ blocks }: PracticeBlockInsightsViewProps) {
  const groups = useMemo(() => groupBlocksByScenario(blocks), [blocks])
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())

  const toggle = (id: string) => {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
      {groups.map((group) => {
        const expanded = expandedIds.has(group.scenarioId)
        return (
          <li
            key={group.scenarioId}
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
                aria-label={`${expanded ? 'Collapse' : 'Expand'} ${group.scenarioName} session context`}
                onClick={() => toggle(group.scenarioId)}
                style={collapseButtonStyle}
              >
                {expanded ? '▼' : '▶'}
              </button>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>
                  <ScenarioCategoryBadge
                    scenarioId={group.scenarioId}
                    scenarioName={group.scenarioName}
                  />
                  {group.scenarioName}
                </div>
                <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
                  {group.blocks.length} practice block
                  {group.blocks.length === 1 ? '' : 's'}
                </div>
              </div>
            </div>
            {expanded && (
              <div style={{ overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    minWidth: 760,
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr style={{ background: 'var(--surface-muted)' }}>
                      <th style={{ padding: '8px 10px', textAlign: 'left' }}>Time</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Runs</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Warm-up</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Peak Pos</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Fatigue</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Std Dev</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Block Avg</th>
                      <th style={{ padding: '8px 10px', textAlign: 'right' }}>Block Peak</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.blocks.map((block) => (
                      <tr key={block.blockId}>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)' }}>
                          {block.startTime.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {block.sessionCount}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {block.warmupProfile.warmupSessionCount} ({formatPercent(block.warmupProfile.warmupPercentage)})
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {formatNumber(block.peakProfile.peakPositionInBlock)}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {block.fatigueProfile.fatigueDetected ? 'Yes' : 'No'}
                          {' / '}
                          {formatPercent(block.fatigueProfile.postPeakDeclinePercent)}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {formatNumber(block.consistencyProfile.standardDeviation)}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {formatNumber(block.formProfile.blockAverageForm)}
                        </td>
                        <td style={{ padding: '8px 10px', borderBottom: '1px solid var(--border)', textAlign: 'right' }}>
                          {formatNumber(block.formProfile.blockPeakForm)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
