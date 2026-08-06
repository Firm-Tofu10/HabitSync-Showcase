'use client'

import type { HabitSummary } from '@/lib/goals/organization'

type GoalHabitAssignmentProps = {
  goalTitle: string
  habits: HabitSummary[]
  assignedHabitIds: Set<string>
  disabled?: boolean
  onToggle: (habitId: string, assigned: boolean) => void
}

export function GoalHabitAssignment({
  goalTitle,
  habits,
  assignedHabitIds,
  disabled = false,
  onToggle,
}: GoalHabitAssignmentProps) {
  if (habits.length === 0) {
    return (
      <p style={{ margin: 0, fontSize: 14, color: 'var(--muted-foreground)' }}>
        No habits yet. Create habits on the dashboard, then assign them here.
      </p>
    )
  }

  return (
    <div>
      <p style={{ margin: '0 0 10px', fontSize: 14, color: 'var(--muted-foreground)' }}>
        Assign habits to <strong>{goalTitle}</strong>. Each habit belongs to at most one goal.
      </p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
        {habits.map((habit) => {
          const checked = assignedHabitIds.has(habit.id)
          return (
            <li key={habit.id}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 14,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  opacity: disabled ? 0.6 : 1,
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={(event) => onToggle(habit.id, event.target.checked)}
                />
                <span>{habit.name}</span>
              </label>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
