'use client'

import { useEffect, useState } from 'react'

import {
  SettingsEditorSection,
  SettingsFieldGroup,
} from '@/components/settings/SettingsEditorSection'
import {
  FormErrorMessage,
  FormSuccessMessage,
  formPrimaryButtonStyle,
} from '@/components/feedback/FormFeedback'
import {
  formatHabitExpectationPriority,
  mergeHabitExpectationIntoConfig,
  normalizeHabitExpectationDraft,
  type HabitExpectation,
  type HabitExpectationFrequency,
  type HabitExpectationPriority,
} from '@/lib/habits/habit-expectation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { resolveHabitExpectation } from '@/lib/habits/habit-expectation-defaults'
import { resolveExpectationUnitPresentation } from '@/lib/habits/expectation-units'
import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import { supabase } from '@/lib/supabase'

const FREQUENCY_OPTIONS: readonly {
  value: HabitExpectationFrequency
  label: string
  helper: string
}[] = [
  {
    value: 'daily',
    label: 'Daily',
    helper: 'Expect progress every habit day.',
  },
  {
    value: 'weekly',
    label: 'Weekly',
    helper: 'Expect progress across the calendar week.',
  },
  {
    value: 'workdays',
    label: 'Workdays',
    helper: 'Expect progress on Monday through Friday.',
  },
]

const PRIORITY_OPTIONS: readonly HabitExpectationPriority[] = [
  'high',
  'medium',
  'low',
  'maintenance',
]

type HabitExpectationsEditorProps = {
  habitId: string
  habitName: string
  archetypeId: ActivityArchetypeId
  archetypeConfig: unknown
  onSaved: () => Promise<void>
}

export function HabitExpectationsEditor({
  habitId,
  habitName,
  archetypeId,
  archetypeConfig,
  onSaved,
}: HabitExpectationsEditorProps) {
  const resolved = resolveHabitExpectation(archetypeConfig, habitName)

  const [frequency, setFrequency] = useState<HabitExpectationFrequency>(resolved.frequency)
  const [targetCount, setTargetCount] = useState(String(resolved.targetCount))
  const [deliberatePractice, setDeliberatePractice] = useState(resolved.deliberatePractice)
  const [priority, setPriority] = useState<HabitExpectationPriority>(resolved.priority)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)

  useEffect(() => {
    const next = resolveHabitExpectation(archetypeConfig, habitName)
    setFrequency(next.frequency === 'custom' ? 'daily' : next.frequency)
    setTargetCount(String(next.targetCount))
    setDeliberatePractice(next.deliberatePractice)
    setPriority(next.priority)
    setError(null)
    setSavedMessage(null)
  }, [archetypeConfig, habitName])

  const saveExpectations = async () => {
    setSaving(true)
    setError(null)
    setSavedMessage(null)

    const normalized = normalizeHabitExpectationDraft({
      frequency,
      targetCount: Number(targetCount),
      deliberatePractice,
      priority,
    })

    if ('error' in normalized) {
      setError(normalized.error)
      setSaving(false)
      return
    }

    const nextConfig = mergeHabitExpectationIntoConfig(archetypeConfig, normalized)

    const { error: updateError } = await supabase
      .from('habits')
      .update({ archetype_config: nextConfig })
      .eq('id', habitId)

    setSaving(false)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setSavedMessage('Expectations saved.')
    await onSaved()
  }

  const unitPresentation = resolveExpectationUnitPresentation({
    habitName,
    archetypeId,
    archetypeConfig: {
      ...(typeof archetypeConfig === 'object' && archetypeConfig ? archetypeConfig : {}),
      habitExpectation: {
        frequency,
        targetCount: Number(targetCount) || 1,
        deliberatePractice,
        priority,
      },
    },
  })

  const targetLabel = unitPresentation.targetLabel
  const targetSuffix = ` ${unitPresentation.unitLabel}`

  return (
    <SettingsEditorSection
      title="Expectations"
      description={`Define what successful completion looks like for this habit. Expectations shape Health, ${PRESENTATION_TERMINOLOGY.todaysFocus}, and dashboard completion.`}
      summary={`${unitPresentation.frequencyLabel} · ${unitPresentation.formattedTarget}`}
    >
      <SettingsFieldGroup
        legend="Frequency"
        helper="How often this habit should contribute meaningful progress."
      >
        {FREQUENCY_OPTIONS.map((option) => (
          <label
            key={option.value}
            style={{
              display: 'block',
              marginBottom: 10,
              fontSize: 14,
              cursor: 'pointer',
              lineHeight: 1.4,
            }}
          >
            <input
              type="radio"
              name="habit-expectation-frequency"
              value={option.value}
              checked={frequency === option.value}
              onChange={() => setFrequency(option.value)}
              style={{ marginRight: 8 }}
            />
            <span style={{ fontWeight: 600 }}>{option.label}</span>
            <span style={{ display: 'block', marginLeft: 22, fontSize: 12, color: 'var(--muted-foreground)' }}>
              {option.helper}
            </span>
          </label>
        ))}
      </SettingsFieldGroup>

      <SettingsFieldGroup
        legend={targetLabel}
        helper="Minimum amount of progress required to satisfy this expectation."
      >
        <input
          type="number"
          min={1}
          step={1}
          value={targetCount}
          onChange={(event) => setTargetCount(event.target.value)}
          style={{ width: 88, marginRight: 8 }}
        />
        <span style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>{targetSuffix}</span>
      </SettingsFieldGroup>

      <SettingsFieldGroup
        legend="Priority"
        helper={`Higher-priority habits surface first in ${PRESENTATION_TERMINOLOGY.todaysFocus} when work remains.`}
      >
        <select
          value={priority}
          onChange={(event) => setPriority(event.target.value as HabitExpectationPriority)}
          style={{ minWidth: 180 }}
        >
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {formatHabitExpectationPriority(option)}
            </option>
          ))}
        </select>
      </SettingsFieldGroup>

      <label
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 8,
          marginBottom: 20,
          fontSize: 14,
          cursor: 'pointer',
          lineHeight: 1.45,
        }}
      >
        <input
          type="checkbox"
          checked={deliberatePractice}
          onChange={(event) => setDeliberatePractice(event.target.checked)}
          style={{ marginTop: 3 }}
        />
        <span>
          <strong>Deliberate practice</strong>
          <span style={{ display: 'block', fontSize: 12, color: 'var(--muted-foreground)' }}>
            {`Marks this habit as skill-building work that deserves extra attention in ${PRESENTATION_TERMINOLOGY.todaysFocus}.`}
          </span>
        </span>
      </label>

      <button
        type="button"
        style={{
          ...formPrimaryButtonStyle(saving),
          background: 'var(--accent)',
          color: 'white',
        }}
        disabled={saving}
        onClick={saveExpectations}
      >
        {saving ? 'Saving…' : 'Save Expectations'}
      </button>

      <FormErrorMessage message={error} />
      <FormSuccessMessage message={savedMessage} />
    </SettingsEditorSection>
  )
}

export function summarizeHabitExpectation(expectation: HabitExpectation): string {
  const parts: string[] = []

  if (expectation.frequency === 'daily') {
    parts.push(
      expectation.targetCount === 1
        ? 'Daily — 1 minimum'
        : `Daily — ${expectation.targetCount} minimum`
    )
  } else if (expectation.frequency === 'weekly') {
    parts.push(`Weekly — target ${expectation.targetCount}`)
  } else if (expectation.frequency === 'workdays') {
    parts.push(`Workdays — target ${expectation.targetCount}`)
  }

  if (expectation.deliberatePractice) {
    parts.push('Deliberate Practice')
  }

  parts.push(formatHabitExpectationPriority(expectation.priority))

  return parts.join(' · ')
}
