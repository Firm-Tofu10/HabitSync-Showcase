'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { isHabitActiveForDashboard } from '@/lib/habits/habit-dashboard-eligibility'
import { describeHabitRelationship } from '@/lib/habits/habit-relationship-presentation'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { supabase } from '@/lib/supabase'

const btn = {
  padding: '6px 12px',
  borderRadius: 6,
  border: 'none' as const,
  cursor: 'pointer',
}

type HabitPortfolioLifecyclePanelProps = {
  userId: string
  habitId: string
  habitName: string
  isActive: boolean
  habits: readonly { id: string; name: string }[]
  onSaved: () => Promise<void>
}

export function HabitPortfolioLifecyclePanel({
  userId,
  habitId,
  habitName,
  isActive,
  habits,
  onSaved,
}: HabitPortfolioLifecyclePanelProps) {
  const repository = useMemo(() => createSupabaseHabitRelationshipRepository(supabase), [])
  const habitNameById = useMemo(
    () => new Map(habits.map((habit) => [habit.id, habit.name])),
    [habits]
  )

  const [relationships, setRelationships] = useState<HabitRelationship[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const reloadRelationships = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const rows = await repository.listForHabit(habitId, userId)
      setRelationships(rows)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Failed to load relationships')
    } finally {
      setLoading(false)
    }
  }, [repository, habitId, userId])

  useEffect(() => {
    void reloadRelationships()
  }, [reloadRelationships])

  const replacedByRelationship = relationships.find(
    (relationship) =>
      relationship.targetHabitId === habitId && relationship.relationshipType === 'replaces'
  )

  const replacesRelationships = relationships.filter(
    (relationship) =>
      relationship.sourceHabitId === habitId && relationship.relationshipType === 'replaces'
  )

  const setActiveState = async (nextActive: boolean) => {
    setSaving(true)
    setError(null)
    setSavedMessage(null)

    const { error: updateError } = await supabase
      .from('habits')
      .update({ is_active: nextActive })
      .eq('id', habitId)
      .eq('user_id', userId)

    setSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setSavedMessage(nextActive ? 'Habit restored to active portfolio.' : 'Habit retired from active dashboard.')
    await onSaved()
  }

  const retireReplacedHabit = async (targetHabitId: string) => {
    setSaving(true)
    setError(null)
    setSavedMessage(null)

    const { error: updateError } = await supabase
      .from('habits')
      .update({ is_active: false })
      .eq('id', targetHabitId)
      .eq('user_id', userId)

    setSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    const targetName = habitNameById.get(targetHabitId) ?? 'habit'
    setSavedMessage(`${targetName} retired from active dashboard. History is preserved.`)
    await onSaved()
  }

  if (loading) {
    return null
  }

  const showPanel =
    !isHabitActiveForDashboard({ is_active: isActive }) ||
    replacedByRelationship ||
    replacesRelationships.length > 0

  if (!showPanel) {
    return null
  }

  return (
    <div
      style={{
        padding: 16,
        borderRadius: 8,
        border: '1px solid var(--border)',
        background: 'var(--surface-muted)',
        marginBottom: 24,
      }}
    >
      <h3 style={{ marginTop: 0, marginBottom: 4 }}>Portfolio Status</h3>
      <p style={{ marginTop: 0, marginBottom: 16, fontSize: 13, color: 'var(--muted-foreground)' }}>
        Retired habits stay in history and analytics but disappear from active dashboard sections.
      </p>

      {!isActive ? (
        <div style={{ marginBottom: 16 }}>
          <p style={{ margin: '0 0 10px', fontSize: 14 }}>
            <strong>{habitName}</strong> is retired from the active portfolio.
          </p>
          <button
            type="button"
            style={{ ...btn, background: 'var(--accent)', color: 'white' }}
            disabled={saving}
            onClick={() => void setActiveState(true)}
          >
            Restore to active portfolio
          </button>
        </div>
      ) : null}

      {isActive && replacedByRelationship ? (
        <div style={{ marginBottom: 16 }}>
          <p style={{ margin: '0 0 10px', fontSize: 14 }}>
            {describeHabitRelationship(replacedByRelationship, habitNameById, habitId)}.
          </p>
          <button
            type="button"
            style={{ ...btn, background: 'var(--accent)', color: 'white' }}
            disabled={saving}
            onClick={() => void setActiveState(false)}
          >
            Retire this habit
          </button>
        </div>
      ) : null}

      {replacesRelationships.length > 0 ? (
        <div>
          <h4 style={{ margin: '0 0 8px', fontSize: 14 }}>Replaced habits</h4>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
            {replacesRelationships.map((relationship) => {
              const targetName =
                habitNameById.get(relationship.targetHabitId) ?? 'Unknown habit'
              return (
                <li key={relationship.id} style={{ marginBottom: 8 }}>
                  {targetName}
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void retireReplacedHabit(relationship.targetHabitId)}
                    style={{
                      ...btn,
                      marginLeft: 8,
                      background: 'transparent',
                      border: '1px solid var(--border)',
                      fontSize: 12,
                    }}
                  >
                    Retire {targetName}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}

      {error ? (
        <p style={{ marginTop: 12, fontSize: 13, color: 'var(--error-foreground)' }}>{error}</p>
      ) : null}
      {savedMessage ? (
        <p style={{ marginTop: 12, fontSize: 13, color: 'var(--muted-foreground)' }}>{savedMessage}</p>
      ) : null}
    </div>
  )
}
