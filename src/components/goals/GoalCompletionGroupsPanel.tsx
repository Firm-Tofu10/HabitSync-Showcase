'use client'

import type { GoalCompletionGroupPresentation } from '@/lib/goals/goal-completion-groups'

export function GoalCompletionGroupsPanel({
  groups,
}: {
  groups: readonly GoalCompletionGroupPresentation[]
}) {
  if (groups.length === 0) {
    return null
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {groups.map((group) => (
        <article
          key={group.id}
          style={{
            padding: '14px 16px',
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
              alignItems: 'flex-start',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{group.name}</h3>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
                {group.summaryLabel}
              </p>
            </div>
            <div style={{ fontSize: 13, textAlign: 'right' }}>
              {group.satisfiedToday ? (
                <>
                  <div style={{ fontWeight: 700, color: 'var(--accent)' }}>✓ Completed today</div>
                  {group.satisfiedByHabitName ? (
                    <div style={{ marginTop: 4, color: 'var(--muted-foreground)' }}>
                      Completed via {group.satisfiedByHabitName}
                    </div>
                  ) : null}
                </>
              ) : (
                <div style={{ color: 'var(--muted-foreground)' }}>○ Not completed today</div>
              )}
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                color: 'var(--muted-foreground)',
              }}
            >
              Members
            </div>
            <ul style={{ margin: '8px 0 0', padding: 0, listStyle: 'none', display: 'grid', gap: 6 }}>
              {group.members.map((member) => (
                <li key={member.habitId} style={{ fontSize: 14, lineHeight: 1.4 }}>
                  <span style={{ marginRight: 8 }}>{member.completedToday ? '✓' : '○'}</span>
                  {member.habitName}
                </li>
              ))}
            </ul>
          </div>

          {group.satisfiedToday && group.satisfiedByHabitName ? (
            <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
              Satisfied by:{' '}
              <strong style={{ color: 'var(--foreground)' }}>{group.satisfiedByHabitName}</strong>
            </p>
          ) : null}
        </article>
      ))}
    </div>
  )
}
