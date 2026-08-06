'use client'

import { useMemo, useState, type FormEvent } from 'react'

import {
  buildArchetypeConfiguration,
  buildHabitInsertPayload,
  buildMetricSeedRows,
  listCreatableArchetypes,
  type ActivityArchetypeId,
  type ArchetypeMetricDefinition,
} from '@/lib/archetypes'
import type { Database } from '@/lib/database.types'
import {
  getHabitNamePlaceholder,
  habitNameValidationMessage,
  isHabitNameValid,
  suggestHabitNameOnArchetypeChange,
} from '@/lib/habits/create-habit-ux'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

const btn = {
  padding: '10px 16px',
  borderRadius: 8,
  border: 'none' as const,
  cursor: 'pointer',
  fontWeight: 600,
  fontSize: 14,
}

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

type CreateHabitFormProps = {
  userId: string
  existingHabits: HabitRow[]
  onCreated: (habits: HabitRow[]) => void
}

export function CreateHabitForm({
  userId,
  existingHabits,
  onCreated,
}: CreateHabitFormProps) {
  const archetypes = useMemo(() => listCreatableArchetypes(), [])
  const [name, setName] = useState('')
  const [userCategoryLabel, setUserCategoryLabel] = useState('')
  const [archetypeId, setArchetypeId] =
    useState<ActivityArchetypeId>('aim_training')
  const [showCustomize, setShowCustomize] = useState(false)
  const [selectedMetricNames, setSelectedMetricNames] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [nameTouched, setNameTouched] = useState(false)

  const selectedArchetype = archetypes.find((item) => item.id === archetypeId)
  const defaultMetricNames =
    selectedArchetype?.defaultMetrics.map((metric) => metric.name) ?? []

  const effectiveMetricNames =
    selectedMetricNames.length > 0 ? selectedMetricNames : defaultMetricNames

  const previewConfiguration = useMemo(() => {
    if (!selectedArchetype) return null

    const metrics: ArchetypeMetricDefinition[] =
      selectedArchetype.defaultMetrics.filter((metric) =>
        effectiveMetricNames.includes(metric.name)
      )

    return buildArchetypeConfiguration(archetypeId, { metrics })
  }, [archetypeId, selectedArchetype, effectiveMetricNames])

  const nameHint = habitNameValidationMessage(name)
  const canSubmit = isHabitNameValid(name) && !submitting

  const selectArchetype = (nextId: ActivityArchetypeId) => {
    const nextArchetype = archetypes.find((item) => item.id === nextId)
    const previousArchetype = archetypes.find((item) => item.id === archetypeId)

    setArchetypeId(nextId)
    setSelectedMetricNames([])
    setShowCustomize(false)
    setError(null)

    if (nextArchetype) {
      setName((current) =>
        suggestHabitNameOnArchetypeChange({
          currentName: current,
          previousArchetypeName: previousArchetype?.name,
          nextArchetypeName: nextArchetype.name,
        })
      )
    }
  }

  const toggleMetric = (metricName: string) => {
    setSelectedMetricNames((current) => {
      const base =
        current.length > 0 ? current : [...defaultMetricNames]
      if (base.includes(metricName)) {
        const next = base.filter((entry) => entry !== metricName)
        return next.length > 0 ? next : base
      }
      return [...base, metricName]
    })
  }

  const createHabit = async () => {
    setNameTouched(true)

    if (!isHabitNameValid(name)) {
      setError('Enter a habit name before creating.')
      return
    }

    const exists = existingHabits.some(
      (habit) => habit.name.toLowerCase() === name.trim().toLowerCase()
    )
    if (exists) {
      setError(`"${name.trim()}" already exists — choose a different name.`)
      return
    }

    const metricsOverride =
      selectedMetricNames.length > 0
        ? selectedArchetype?.defaultMetrics.filter((metric) =>
            effectiveMetricNames.includes(metric.name)
          )
        : undefined

    const { habit, configuration } = buildHabitInsertPayload({
      name: name.trim(),
      userId,
      archetypeId,
      userCategoryLabel: userCategoryLabel.trim() || undefined,
      configOverrides: metricsOverride ? { metrics: metricsOverride } : undefined,
    })

    setSubmitting(true)
    setError(null)

    const { data: createdHabit, error: habitError } = await supabase
      .from('habits')
      .insert([habit])
      .select('*')
      .single()

    if (habitError || !createdHabit) {
      setSubmitting(false)
      setError(habitError?.message ?? 'Failed to create habit.')
      return
    }

    const metricRows = buildMetricSeedRows(createdHabit.id, configuration)
    if (metricRows.length > 0) {
      await supabase.from('metrics').insert(metricRows)
    }

    const { data: habits } = await supabase
      .from('habits')
      .select('*')
      .eq('user_id', userId)

    setName('')
    setUserCategoryLabel('')
    setArchetypeId('aim_training')
    setSelectedMetricNames([])
    setShowCustomize(false)
    setNameTouched(false)
    setSubmitting(false)
    onCreated(habits ?? [])
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (canSubmit) {
      void createHabit()
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 16 }}>
      <div>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
          Step 1 — Choose activity type
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: 8,
          }}
        >
          {archetypes.map((archetype) => {
            const selected = archetype.id === archetypeId
            return (
              <button
                key={archetype.id}
                type="button"
                onClick={() => selectArchetype(archetype.id)}
                style={{
                  textAlign: 'left',
                  padding: selected ? '14px 16px' : '12px 14px',
                  borderRadius: 10,
                  border: selected
                    ? '2px solid var(--accent)'
                    : '1px solid var(--border)',
                  background: selected ? 'var(--surface-muted)' : 'var(--surface)',
                  cursor: 'pointer',
                  transform: selected ? 'scale(1.02)' : 'none',
                  transition: 'transform 0.15s ease, padding 0.15s ease',
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14 }}>{archetype.name}</div>
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--muted-foreground)',
                    marginTop: 4,
                    lineHeight: 1.4,
                  }}
                >
                  {archetype.tagline}
                </div>
                {archetype.status === 'preview' && (
                  <div
                    style={{
                      fontSize: 11,
                      color: 'var(--accent)',
                      marginTop: 6,
                      fontWeight: 600,
                    }}
                  >
                    Preview
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label htmlFor="habit-name" style={{ fontSize: 13, fontWeight: 600 }}>
          Step 2 — Name your habit
        </label>
        <input
          id="habit-name"
          name="habitName"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setError(null)
          }}
          onBlur={() => setNameTouched(true)}
          placeholder={getHabitNamePlaceholder(archetypeId)}
          autoComplete="off"
          style={inputStyle}
        />
        <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Shown on your dashboard. Defaults to the activity type — edit anytime.
        </p>
        {nameTouched && nameHint && (
          <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--error-foreground, #c00)' }}>
            {nameHint}
          </p>
        )}
      </div>

      {previewConfiguration && selectedArchetype && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface-muted)',
            fontSize: 12,
            lineHeight: 1.45,
            color: 'var(--muted-foreground)',
          }}
        >
          <strong style={{ color: 'var(--foreground)' }}>{selectedArchetype.name}</strong>
          {' — '}
          {previewConfiguration.metrics.length} metrics ·{' '}
          {previewConfiguration.categories.map((category) => category.label).join(', ')}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setShowCustomize((value) => !value)}
          style={{
            ...btn,
            background: 'transparent',
            border: '1px solid var(--border)',
            width: '100%',
            textAlign: 'left',
          }}
        >
          {showCustomize ? 'Customize metrics ▲' : 'Customize metrics ▼'}
        </button>
      </div>

      {showCustomize && selectedArchetype && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 10,
            border: '1px solid var(--border)',
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
            Metrics to track
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            {selectedArchetype.defaultMetrics.map((metric) => {
              const checked = effectiveMetricNames.includes(metric.name)
              return (
                <label
                  key={metric.name}
                  style={{ fontSize: 13, display: 'flex', gap: 8, alignItems: 'center' }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMetric(metric.name)}
                  />
                  {metric.name} ({metric.unit}, {metric.direction.replace('_', ' ')})
                </label>
              )
            })}
          </div>

          <div style={{ marginTop: 14 }}>
            <label htmlFor="habit-display-label" style={{ fontSize: 13, fontWeight: 600 }}>
              Display category override
            </label>
            <input
              id="habit-display-label"
              value={userCategoryLabel}
              onChange={(event) => setUserCategoryLabel(event.target.value)}
              placeholder="e.g. Gaming (optional — not the habit name)"
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {error && (
        <p style={{ margin: 0, fontSize: 13, color: 'var(--destructive, #c00)' }} role="alert">
          {error}
        </p>
      )}

      <div>
        <button
          type="submit"
          style={{
            ...btn,
            background: canSubmit ? 'var(--accent)' : 'var(--button-disabled)',
            color: 'white',
            cursor: canSubmit ? 'pointer' : 'not-allowed',
          }}
          disabled={!canSubmit}
        >
          {submitting ? 'Creating…' : 'Create habit'}
        </button>
      </div>
    </form>
  )
}
