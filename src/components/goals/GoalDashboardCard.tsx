'use client'

import Link from 'next/link'

import { GoalHealthPanel } from '@/components/goals/GoalHealthPanel'
import { goalDetailPath } from '@/lib/navigation/goal-routes'
import type { GoalPortfolioSummary } from '@/lib/goals/goal-dashboard'
import { presentGoalMemberEvidence } from '@/lib/goals/goal-health-evidence-presentation'
import { getGoalPresentationIcon } from '@/lib/goals/goal-icons'
import { presentGoalHealthStatusLabel } from '@/lib/goals/goal-health'
import {
  dashboardActionButtonStyle,
  dashboardPrimaryActionButtonStyle,
} from '@/lib/presentation/dashboard-habit-card'
import {
  dashboardMetaLineStyle,
  dashboardSectionStyles,
  dashboardSectionTitleStyle,
} from '@/lib/presentation/dashboard-ui'

type GoalDashboardCardProps = {
  summary: GoalPortfolioSummary
  index: number
  onEdit?: (goalId: string) => void
  busy?: boolean
}

export function GoalDashboardCard({ summary, index, onEdit, busy = false }: GoalDashboardCardProps) {
  const { goal, counts, latestActivityLabel, members, goalHealth, completionGroups } = summary
  const evidenceContext = {
    referenceDate: goalHealth.referenceDate,
    completionGroups,
  }
  const attentionHabit = goalHealth.weakestHabits[0]

  const metaParts = [
    `${counts.totalHabits} ${counts.totalHabits === 1 ? 'habit' : 'habits'}`,
    presentGoalHealthStatusLabel(goalHealth.overallStatus),
    latestActivityLabel ? `latest ${latestActivityLabel}` : null,
    goalHealth.attentionCount > 0 && attentionHabit ? `needs attention: ${attentionHabit.habitName}` : null,
  ].filter(Boolean)

  return (
    <article style={dashboardSectionStyles.card}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <Link
            href={goalDetailPath(goal.id)}
            style={{
              ...dashboardSectionTitleStyle,
              fontSize: 17,
              color: 'var(--foreground)',
              textDecoration: 'none',
              display: 'inline-block',
            }}
          >
            <span aria-hidden style={{ marginRight: 8 }}>
              {getGoalPresentationIcon(index)}
            </span>
            {goal.title}
          </Link>
          {goal.description ? (
            <p style={{ ...dashboardMetaLineStyle, marginTop: 4 }}>{goal.description}</p>
          ) : null}
          <p style={dashboardMetaLineStyle}>{metaParts.join(' · ')}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href={goalDetailPath(goal.id)} style={dashboardPrimaryActionButtonStyle}>
            View
          </Link>
          {onEdit ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit(goal.id)}
              style={{ ...dashboardActionButtonStyle, cursor: busy ? 'not-allowed' : 'pointer' }}
              aria-label={`Edit ${goal.title}`}
            >
              Edit
            </button>
          ) : null}
        </div>
      </div>

      <GoalHealthPanel
        health={goalHealth}
        members={members}
        evidenceContext={evidenceContext}
        compact
      />

      {members.length > 0 ? (
        <div style={{ marginTop: 12 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: 'var(--muted-foreground)',
              marginBottom: 6,
            }}
          >
            Habits
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
            {members.slice(0, 4).map((member) => {
              const evidence = presentGoalMemberEvidence(member, evidenceContext)
              return (
                <li
                  key={member.habitId}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 10,
                    fontSize: 13,
                  }}
                >
                  <span>{member.habitName}</span>
                  <span style={{ color: 'var(--muted-foreground)', flexShrink: 0 }}>
                    {evidence.label}
                  </span>
                </li>
              )
            })}
          </ul>
          {members.length > 4 ? (
            <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
              +{members.length - 4} more
            </p>
          ) : null}
        </div>
      ) : (
        <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
          No habits assigned yet.
        </p>
      )}
    </article>
  )
}
