'use client'

import { useEffect, useState } from 'react'

import {
  SettingsEditorSection,
  SettingsFieldGroup,
  settingsActionButtonStyle,
  settingsFeedbackStyle,
} from '@/components/settings/SettingsEditorSection'
import {
  archetypeSupportsActivityTypes,
  formatArchetypeActivityTypeLabel,
  listArchetypeActivityTypes,
  mergeHabitActivityTypeConfigIntoArchetypeConfig,
  type ArchetypeActivityTypeId,
} from '@/lib/archetypes/activity-types'
import { resolveHabitRecommendedActivityType } from '@/lib/archetypes/activity-type-defaults'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { supabase } from '@/lib/supabase'

type HabitActivityTypeEditorProps = {
  habitId: string
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeConfig: unknown
  onSaved: () => Promise<void>
}

export function HabitActivityTypeEditor({
  habitId,
  habitName,
  archetypeId,
  archetypeConfig,
  onSaved,
}: HabitActivityTypeEditorProps) {
  const supported = archetypeSupportsActivityTypes(archetypeId)
  const activityTypes = listArchetypeActivityTypes(archetypeId)
  const resolved = resolveHabitRecommendedActivityType(archetypeId, archetypeConfig, habitName)

  const [recommendedTypeId, setRecommendedTypeId] = useState<ArchetypeActivityTypeId>(
    resolved ?? activityTypes[0]?.id ?? ''
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  useEffect(() => {
    const next = resolveHabitRecommendedActivityType(archetypeId, archetypeConfig, habitName)
    setRecommendedTypeId(next ?? activityTypes[0]?.id ?? '')
    setError(null)
    setSavedMessage(null)
  }, [archetypeConfig, habitName, archetypeId, activityTypes])

  if (!supported) {
    return null
  }

  const saveRecommendedType = async () => {
    if (!recommendedTypeId) {
      setError('Select a recommended activity type.')
      return
    }

    setSaving(true)
    setError(null)
    setSavedMessage(null)

    const nextConfig = mergeHabitActivityTypeConfigIntoArchetypeConfig(archetypeConfig, {
      recommendedTypeId,
    })

    const { error: updateError } = await supabase
      .from('habits')
      .update({ archetype_config: nextConfig })
      .eq('id', habitId)

    setSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setSavedMessage('Recommended activity type saved.')
    await onSaved()
  }

  return (
    <SettingsEditorSection
      title="Activity Type"
      description="Choose the default activity type for future log sessions on this habit."
      summary={`Current default: ${formatArchetypeActivityTypeLabel(archetypeId, recommendedTypeId)}`}
    >
      <SettingsFieldGroup
        legend="Recommended type"
        helper="Pre-selects the most common session type when you open the log form."
      >
        <select
          value={recommendedTypeId}
          onChange={(event) => setRecommendedTypeId(event.target.value)}
          style={{ minWidth: 240 }}
        >
          {activityTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.label}
            </option>
          ))}
        </select>
      </SettingsFieldGroup>

      <button
        type="button"
        style={{
          ...settingsActionButtonStyle,
          background: 'var(--accent)',
          color: 'white',
          opacity: saving ? 0.7 : 1,
        }}
        disabled={saving}
        onClick={() => void saveRecommendedType()}
      >
        {saving ? 'Saving…' : 'Save Activity Type'}
      </button>

      {error ? (
        <p style={{ ...settingsFeedbackStyle, color: 'var(--error-foreground)' }}>{error}</p>
      ) : null}
      {savedMessage ? (
        <p style={{ ...settingsFeedbackStyle, color: 'var(--muted-foreground)' }}>{savedMessage}</p>
      ) : null}
    </SettingsEditorSection>
  )
}
