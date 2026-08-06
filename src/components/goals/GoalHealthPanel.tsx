'use client'

import { GoalHealthStoryList } from '@/components/goals/GoalHealthStoryList'
import type { GoalHealthSummary } from '@/lib/goals/goal-health'
import type { GoalHabitMemberSummary } from '@/lib/goals/goal-dashboard'
import {
  composeGoalHealthStoryLines,
  type GoalHealthEvidenceContext,
} from '@/lib/goals/goal-health-evidence-presentation'
import {
  goalHealthStatusColor,
  presentGoalHealthStatusLabel,
} from '@/lib/goals/goal-health'

type GoalHealthPanelProps = {
  health: GoalHealthSummary
  members?: readonly GoalHabitMemberSummary[]
  evidenceContext?: GoalHealthEvidenceContext
  compact?: boolean
}

export function GoalHealthPanel({
  health,
  members = [],
  evidenceContext,
  compact = false,
}: GoalHealthPanelProps) {
  const statusLabel = presentGoalHealthStatusLabel(health.overallStatus)
  const statusColor = goalHealthStatusColor(health.overallStatus)
  const strongest = health.strongestHabits[0]
  const weakest = health.weakestHabits[0]
  const storyLines = composeGoalHealthStoryLines(members, evidenceContext)

  return (
    <div
      style={{
        marginTop: compact ? 10 : 0,
        padding: compact ? '10px 12px' : '14px 16px',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 12,
          alignItems: compact ? 'center' : 'flex-start',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: 11, color: 'var(--muted-foreground)' }}>Goal Health</div>
          <div style={{ fontSize: compact ? 18 : 24, fontWeight: 700, color: statusColor }}>
            {statusLabel}
          </div>
        </div>
        {!compact ? (
          <div style={{ fontSize: 12, color: 'var(--muted-foreground)', textAlign: 'right' }}>
            Confidence {Math.round(health.confidence * 100)}%
          </div>
        ) : null}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: 8,
          marginTop: 12,
          fontSize: 12,
        }}
      >
        <CountPill label="Healthy" value={health.healthyCount} />
        <CountPill label="Attention" value={health.attentionCount} />
        <CountPill label="Dormant" value={health.dormantCount} />
      </div>

      {!compact ? <GoalHealthStoryList lines={storyLines} /> : null}

      {(strongest || weakest) && !compact ? (
        <div style={{ marginTop: 12, display: 'grid', gap: 6, fontSize: 13 }}>
          {strongest ? (
            <p style={{ margin: 0, color: 'var(--muted-foreground)' }}>
              Strongest: <strong style={{ color: 'var(--foreground)' }}>{strongest.habitName}</strong>
            </p>
          ) : null}
          {weakest && health.attentionCount > 0 ? (
            <p style={{ margin: 0, color: 'var(--muted-foreground)' }}>
              Needs attention:{' '}
              <strong style={{ color: 'var(--foreground)' }}>{weakest.habitName}</strong>
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function CountPill({ label, value }: { label: string; value: number }) {
  return (
    <div
      style={{
        padding: '8px 10px',
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--background)',
      }}
    >
      <div style={{ color: 'var(--muted-foreground)' }}>{label}</div>
      <div style={{ fontWeight: 700, marginTop: 2 }}>{value}</div>
    </div>
  )
}
