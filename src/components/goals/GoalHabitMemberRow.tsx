'use client'

import Link from 'next/link'

import {
  presentGoalMemberEvidence,
  type GoalHealthEvidenceContext,
} from '@/lib/goals/goal-health-evidence-presentation'
import type { GoalHabitMemberSummary } from '@/lib/goals/goal-dashboard'

const CATEGORY_COLORS: Record<
  ReturnType<typeof presentGoalMemberEvidence>['category'],
  string
> = {
  healthy: '#16a34a',
  needs_attention: '#dc2626',
  building_history: 'var(--accent)',
  retired: 'var(--muted-foreground)',
  dormant: 'var(--muted-foreground)',
  recently_active: '#2563eb',
  not_due_yet: '#64748b',
  neutral: '#64748b',
  capacity_paused: '#64748b',
}

type GoalHabitMemberRowProps = {
  member: GoalHabitMemberSummary
  evidenceContext?: GoalHealthEvidenceContext
}

export function GoalHabitMemberRow({ member, evidenceContext }: GoalHabitMemberRowProps) {
  const evidence = presentGoalMemberEvidence(member, evidenceContext)
  const color = CATEGORY_COLORS[evidence.category]

  const content = (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        padding: '12px 14px',
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>{member.habitName}</div>
        <div style={{ fontSize: 12, color: 'var(--muted-foreground)', marginTop: 4, lineHeight: 1.45 }}>
          {evidence.detailLine}
        </div>
        {member.latestActivityLabel ? (
          <div style={{ fontSize: 11, color: 'var(--muted-foreground)', marginTop: 4 }}>
            Latest activity: {member.latestActivityLabel}
          </div>
        ) : null}
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color }}>{evidence.label}</div>
      </div>
    </div>
  )

  if (member.overviewHref) {
    return (
      <Link href={member.overviewHref} style={{ textDecoration: 'none', color: 'inherit' }}>
        {content}
      </Link>
    )
  }

  return content
}
