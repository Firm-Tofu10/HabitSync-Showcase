'use client'

import type { GoalCompletionGroupPresentation } from '@/lib/goals/goal-completion-groups'
import { dashboardBadgeStyles } from '@/lib/presentation/dashboard-ui'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'

export function DashboardGoalCompletionGroupsSummary({
  groups,
}: {
  groups: readonly GoalCompletionGroupPresentation[]
}) {
  if (groups.length === 0) {
    return null
  }

  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
      {groups.map((group) => (
        <div
          key={group.id}
          style={{
            fontSize: 12,
            lineHeight: 1.45,
            color: 'var(--muted-foreground)',
          }}
        >
          <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>{group.name}</span>
          {' — '}
          {group.satisfiedToday ? (
            <span style={dashboardBadgeStyles.completed}>
              ✓ {PRESENTATION_TERMINOLOGY.completedToday}
              {group.satisfiedByHabitName ? ` via ${group.satisfiedByHabitName}` : ''}
            </span>
          ) : (
            <span>Open today</span>
          )}
        </div>
      ))}
    </div>
  )
}
