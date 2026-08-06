'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'

import { HabitSearchSelect } from '@/components/settings/HabitSearchSelect'
import {
  SettingsEditorSection,
  SettingsFieldGroup,
  settingsActionButtonStyle,
  settingsFeedbackStyle,
} from '@/components/settings/SettingsEditorSection'
import {
  buildHabitNameIndex,
  describeHabitRelationship,
  formatHabitRelationshipTypeLabel,
} from '@/lib/habits/habit-relationship-presentation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { createSupabaseHabitRelationshipRepository } from '@/lib/habits/supabase-habit-relationship-repository'
import type { HabitRelationship } from '@/lib/habits/habit-relationship-types'
import { supabase } from '@/lib/supabase'

type HabitRelationshipsEditorProps = {
  userId: string
  habitId: string
  habits: readonly { id: string; name: string }[]
}

const RELATIONSHIP_GUIDANCE = {
  equivalent: {
    title: 'Equivalent habits',
    summary:
      'Habits that represent the same intention. Recent Activity can merge them. When both still need attention, both can appear in Today\'s Focus; completing either today clears the sibling.',
    example: 'Reading and Podcasts appear as one learning-input family on the timeline.',
  },
  alternativeFulfillment: {
    title: 'Linked habits',
    summary:
      'Habits that share one weekly target. Progress pools across them; completing the shared target counts for the whole group.',
    example: 'Podcast ×2 + Audiobook ×1 satisfies a weekly 3-session learning target.',
  },
  replaces: {
    title: 'Portfolio replacement',
    summary:
      'This habit has taken over the role of another habit. Useful when you retire an old routine but want to keep historical context.',
    example: 'A new gym program replacing an older workout habit.',
  },
  completionGroups: {
    title: 'Completion groups',
    summary:
      'Configured inside a goal — not here. Completing any one member satisfies the shared daily obligation for the group.',
    example: 'Project Work — HabitSync, TraderForge, or KeyPass counts once per day.',
  },
} as const

export function HabitRelationshipsEditor({
  userId,
  habitId,
  habits,
}: HabitRelationshipsEditorProps) {
  const repository = useMemo(() => createSupabaseHabitRelationshipRepository(supabase), [])
  const selectableHabits = useMemo(
    () => habits.filter((habit) => habit.id !== habitId),
    [habits, habitId]
  )
  const habitNameById = useMemo(() => buildHabitNameIndex(habits), [habits])

  const [relationships, setRelationships] = useState<HabitRelationship[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  const [equivalentHabitId, setEquivalentHabitId] = useState('')
  const [equivalentMutual, setEquivalentMutual] = useState(true)
  const [alternativeFulfillmentHabitId, setAlternativeFulfillmentHabitId] = useState('')
  const [alternativeFulfillmentMutual, setAlternativeFulfillmentMutual] = useState(true)
  const [replacesHabitId, setReplacesHabitId] = useState('')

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

  const outgoing = relationships.filter((relationship) => relationship.sourceHabitId === habitId)
  const incoming = relationships.filter((relationship) => relationship.targetHabitId === habitId)

  const addEquivalent = async () => {
    if (!equivalentHabitId) {
      setError('Select a habit for an equivalent relationship.')
      return
    }

    setError(null)
    setSavedMessage(null)

    try {
      await repository.create({
        userId,
        sourceHabitId: habitId,
        targetHabitId: equivalentHabitId,
        relationshipType: 'equivalent',
      })

      if (equivalentMutual) {
        await repository.create({
          userId,
          sourceHabitId: equivalentHabitId,
          targetHabitId: habitId,
          relationshipType: 'equivalent',
        })
      }

      setEquivalentHabitId('')
      setSavedMessage('Equivalent relationship saved.')
      await reloadRelationships()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save relationship')
    }
  }

  const addAlternativeFulfillment = async () => {
    if (!alternativeFulfillmentHabitId) {
      setError('Select a habit for an alternative fulfillment relationship.')
      return
    }

    setError(null)
    setSavedMessage(null)

    try {
      await repository.create({
        userId,
        sourceHabitId: habitId,
        targetHabitId: alternativeFulfillmentHabitId,
        relationshipType: 'alternative_fulfillment',
      })

      if (alternativeFulfillmentMutual) {
        await repository.create({
          userId,
          sourceHabitId: alternativeFulfillmentHabitId,
          targetHabitId: habitId,
          relationshipType: 'alternative_fulfillment',
        })
      }

      setAlternativeFulfillmentHabitId('')
      setSavedMessage('Linked habits saved.')
      await reloadRelationships()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save relationship')
    }
  }

  const addReplacement = async () => {
    if (!replacesHabitId) {
      setError('Select the habit this one replaces.')
      return
    }

    setError(null)
    setSavedMessage(null)

    try {
      await repository.create({
        userId,
        sourceHabitId: habitId,
        targetHabitId: replacesHabitId,
        relationshipType: 'replaces',
      })

      setReplacesHabitId('')
      setSavedMessage('Portfolio replacement saved.')
      await reloadRelationships()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Failed to save relationship')
    }
  }

  const removeRelationship = async (relationshipId: string) => {
    setError(null)
    setSavedMessage(null)

    try {
      await repository.delete(relationshipId, userId)
      setSavedMessage('Relationship removed.')
      await reloadRelationships()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Failed to remove relationship')
    }
  }

  return (
    <SettingsEditorSection
      title="Relationships"
      description={`Explain how this habit connects to others. Relationships shape ${PRESENTATION_TERMINOLOGY.todaysFocus} and shared targets — they do not change ${PRESENTATION_TERMINOLOGY.healthScore}.`}
    >
      {loading ? (
        <p style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>Loading relationships…</p>
      ) : null}

      {(outgoing.length > 0 || incoming.length > 0) && !loading ? (
        <SettingsFieldGroup legend="Current relationships">
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.5 }}>
            {[...outgoing, ...incoming].map((relationship) => (
              <li key={relationship.id} style={{ marginBottom: 10 }}>
                <span style={{ fontWeight: 600 }}>
                  {formatHabitRelationshipTypeLabel(relationship.relationshipType)}
                </span>
                {' — '}
                {describeHabitRelationship(relationship, habitNameById, habitId)}
                <button
                  type="button"
                  onClick={() => void removeRelationship(relationship.id)}
                  style={{
                    ...settingsActionButtonStyle,
                    marginLeft: 8,
                    background: 'transparent',
                    border: '1px solid var(--border)',
                    fontSize: 12,
                    fontWeight: 500,
                  }}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </SettingsFieldGroup>
      ) : null}

      <div
        style={{
          marginBottom: 20,
          padding: '12px 14px',
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--surface)',
          fontSize: 12,
          lineHeight: 1.5,
          color: 'var(--muted-foreground)',
        }}
      >
        <strong style={{ color: 'var(--foreground)' }}>{RELATIONSHIP_GUIDANCE.completionGroups.title}</strong>
        <p style={{ margin: '6px 0 0' }}>{RELATIONSHIP_GUIDANCE.completionGroups.summary}</p>
        <p style={{ margin: '6px 0 0' }}>
          Example: {RELATIONSHIP_GUIDANCE.completionGroups.example}
        </p>
      </div>

      <SettingsFieldGroup
        legend={RELATIONSHIP_GUIDANCE.equivalent.title}
        helper={`${RELATIONSHIP_GUIDANCE.equivalent.summary} Example: ${RELATIONSHIP_GUIDANCE.equivalent.example}`}
      >
        <HabitSearchSelect
          habits={selectableHabits}
          value={equivalentHabitId}
          onChange={setEquivalentHabitId}
          placeholder="Search equivalent habit…"
        />
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 12,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={equivalentMutual}
            onChange={(event) => setEquivalentMutual(event.target.checked)}
          />
          Both habits satisfy each other (recommended)
        </label>
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            style={{ ...settingsActionButtonStyle, background: 'var(--accent)', color: 'white' }}
            onClick={() => void addEquivalent()}
          >
            Add equivalent habit
          </button>
        </div>
      </SettingsFieldGroup>

      <SettingsFieldGroup
        legend={RELATIONSHIP_GUIDANCE.alternativeFulfillment.title}
        helper={`${RELATIONSHIP_GUIDANCE.alternativeFulfillment.summary} Example: ${RELATIONSHIP_GUIDANCE.alternativeFulfillment.example}`}
      >
        <HabitSearchSelect
          habits={selectableHabits}
          value={alternativeFulfillmentHabitId}
          onChange={setAlternativeFulfillmentHabitId}
          placeholder="Search shared-target habit…"
        />
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 12,
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={alternativeFulfillmentMutual}
            onChange={(event) => setAlternativeFulfillmentMutual(event.target.checked)}
          />
          Both habits share the same target (recommended)
        </label>
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            style={{ ...settingsActionButtonStyle, background: 'var(--accent)', color: 'white' }}
            onClick={() => void addAlternativeFulfillment()}
          >
            Add alternative fulfillment
          </button>
        </div>
      </SettingsFieldGroup>

      <SettingsFieldGroup
        legend={RELATIONSHIP_GUIDANCE.replaces.title}
        helper={`${RELATIONSHIP_GUIDANCE.replaces.summary} Example: ${RELATIONSHIP_GUIDANCE.replaces.example}`}
      >
        <HabitSearchSelect
          habits={selectableHabits}
          value={replacesHabitId}
          onChange={setReplacesHabitId}
          placeholder="Search replaced habit…"
        />
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            style={{ ...settingsActionButtonStyle, background: 'var(--accent)', color: 'white' }}
            onClick={() => void addReplacement()}
          >
            Mark as portfolio replacement
          </button>
        </div>
      </SettingsFieldGroup>

      {error ? (
        <p style={{ ...settingsFeedbackStyle, color: 'var(--error-foreground)' }}>{error}</p>
      ) : null}
      {savedMessage ? (
        <p style={{ ...settingsFeedbackStyle, color: 'var(--muted-foreground)' }}>{savedMessage}</p>
      ) : null}
    </SettingsEditorSection>
  )
}
