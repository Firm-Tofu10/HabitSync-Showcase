'use client'

import { useEffect, useMemo, useState } from 'react'

import type { Goal } from '@/lib/goals'
import type { HabitSummary } from '@/lib/goals/organization'

import { GoalHabitAssignment } from './GoalHabitAssignment'

const inputStyle = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  marginTop: 6,
} as const

const btn = {
  padding: '8px 14px',
  borderRadius: 8,
  border: 'none' as const,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 13,
}

type GoalEditorPanelProps = {
  goal: Goal
  habits: HabitSummary[]
  habitGoalMap: Record<string, string>
  canMoveUp: boolean
  canMoveDown: boolean
  busy?: boolean
  onSave: (input: { title: string; description: string | null; displayOrder: number }) => Promise<void>
  onArchive: () => Promise<void>
  onRestore: () => Promise<void>
  onMove: (direction: 'up' | 'down') => Promise<void>
  onAssignHabit: (habitId: string, assigned: boolean) => Promise<void>
  onClose: () => void
}

export function GoalEditorPanel({
  goal,
  habits,
  habitGoalMap,
  canMoveUp,
  canMoveDown,
  busy = false,
  onSave,
  onArchive,
  onRestore,
  onMove,
  onAssignHabit,
  onClose,
}: GoalEditorPanelProps) {
  const [title, setTitle] = useState(goal.title)
  const [description, setDescription] = useState(goal.description ?? '')
  const [displayOrder, setDisplayOrder] = useState(String(goal.displayOrder))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setTitle(goal.title)
    setDescription(goal.description ?? '')
    setDisplayOrder(String(goal.displayOrder))
  }, [goal])

  const assignedHabitIds = useMemo(() => {
    const ids = new Set<string>()
    for (const habit of habits) {
      if (habitGoalMap[habit.id] === goal.id) {
        ids.add(habit.id)
      }
    }
    return ids
  }, [goal.id, habitGoalMap, habits])

  const canRestore = goal.status === 'complete' || goal.status === 'retired'
  const isArchived = goal.status === 'archived'
  const canEditHabits = !isArchived

  const handleSave = async () => {
    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      return
    }

    const parsedOrder = Number(displayOrder)
    if (!Number.isFinite(parsedOrder)) {
      return
    }

    setSaving(true)
    try {
      await onSave({
        title: trimmedTitle,
        description: description.trim() || null,
        displayOrder: parsedOrder,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <section
      style={{
        marginTop: 16,
        padding: 18,
        border: '1px solid var(--border)',
        borderRadius: 10,
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: 18 }}>Edit goal</h3>
        <button
          type="button"
          onClick={onClose}
          style={{ ...btn, background: 'transparent', border: '1px solid var(--border)' }}
        >
          Close
        </button>
      </div>

      {goal.status !== 'active' ? (
        <p style={{ margin: '10px 0 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
          Status: <strong>{goal.status}</strong>
          {isArchived ? ' — archived goals cannot be restored.' : ''}
        </p>
      ) : null}

      <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
        <label style={{ fontSize: 14 }}>
          Title
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            style={inputStyle}
            disabled={busy || saving || isArchived}
          />
        </label>
        <label style={{ fontSize: 14 }}>
          Description
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={2}
            style={{ ...inputStyle, resize: 'vertical' as const }}
            disabled={busy || saving || isArchived}
          />
        </label>
        <label style={{ fontSize: 14, maxWidth: 160 }}>
          Display order
          <input
            type="number"
            value={displayOrder}
            onChange={(event) => setDisplayOrder(event.target.value)}
            style={inputStyle}
            disabled={busy || saving || isArchived}
          />
        </label>
      </div>

      {!isArchived ? (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 14 }}>
          <button
            type="button"
            disabled={busy || saving}
            onClick={() => void handleSave()}
            style={{
              ...btn,
              background: busy || saving ? 'var(--button-disabled)' : 'var(--accent)',
              color: '#fff',
            }}
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            disabled={!canMoveUp || busy}
            onClick={() => void onMove('up')}
            style={{ ...btn, background: 'transparent', border: '1px solid var(--border)' }}
          >
            Move up
          </button>
          <button
            type="button"
            disabled={!canMoveDown || busy}
            onClick={() => void onMove('down')}
            style={{ ...btn, background: 'transparent', border: '1px solid var(--border)' }}
          >
            Move down
          </button>
          {canRestore ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onRestore()}
              style={{ ...btn, background: 'transparent', border: '1px solid var(--border)' }}
            >
              Restore to active
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={() => void onArchive()}
            style={{
              ...btn,
              background: 'transparent',
              border: '1px solid var(--border)',
              color: 'var(--error-foreground)',
            }}
          >
            Archive
          </button>
        </div>
      ) : null}

      <div style={{ marginTop: 20 }}>
        <h4 style={{ margin: '0 0 8px', fontSize: 15 }}>Habit assignment</h4>
        <GoalHabitAssignment
          goalTitle={goal.title}
          habits={habits}
          assignedHabitIds={assignedHabitIds}
          disabled={!canEditHabits || busy}
          onToggle={(habitId, assigned) => void onAssignHabit(habitId, assigned)}
        />
      </div>
    </section>
  )
}
