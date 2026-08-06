'use client'

import type { Goal } from '@/lib/goals'
import { getGoalPresentationIcon } from '@/lib/goals/goal-icons'

const btn = {
  padding: '6px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'transparent',
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
}

type GoalListProps = {
  goals: Goal[]
  habitCounts: Record<string, number>
  editingGoalId: string | null
  busy?: boolean
  onEdit: (goalId: string) => void
}

export function GoalList({
  goals,
  habitCounts,
  editingGoalId,
  busy = false,
  onEdit,
}: GoalListProps) {
  if (goals.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: 14, color: 'var(--muted-foreground)' }}>
        No goals yet. Create one above to organize your habits.
      </p>
    )
  }

  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 12 }}>
      {goals.map((goal, index) => {
        const habitCount = habitCounts[goal.id] ?? 0
        const isEditing = editingGoalId === goal.id

        return (
          <li
            key={goal.id}
            style={{
              padding: '14px 16px',
              border: '1px solid var(--border)',
              borderRadius: 10,
              background: isEditing ? 'var(--surface-muted)' : 'var(--background)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>
                  <span aria-hidden style={{ marginRight: 8 }}>
                    {getGoalPresentationIcon(index)}
                  </span>
                  {goal.title}
                </div>
                {goal.description ? (
                  <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted-foreground)' }}>
                    {goal.description}
                  </p>
                ) : null}
                <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
                  {habitCount} {habitCount === 1 ? 'Habit' : 'Habits'}
                  {goal.status !== 'active' ? ` · ${goal.status}` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => onEdit(goal.id)}
                style={btn}
                aria-label={`Edit ${goal.title}`}
              >
                ⚙ Edit
              </button>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
