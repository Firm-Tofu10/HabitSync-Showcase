'use client'

import { useEffect, useMemo, useState } from 'react'

import type { CapacityEvent } from '@/lib/capacity'
import {
  buildDefaultVacationActiveHabitIds,
  buildVacationCapacityEventInput,
  buildVacationPresentationSelection,
  formatCapacityEventDateRange,
  listActiveCapacityEvents,
  listScheduledCapacityEvents,
  partitionVacationPresentationSelection,
  presentCapacityEventTypeLabel,
  resolveVacationActiveHabitOptions,
  type VacationPresentationChoice,
} from '@/lib/capacity'
import { createSupabaseCapacityEventRepository } from '@/lib/capacity/supabase-capacity-event-repository'
import type { Database } from '@/lib/database.types'
import { supabase } from '@/lib/supabase'

type HabitRow = Database['public']['Tables']['habits']['Row']

const PRESENTATION_CHOICES: {
  value: VacationPresentationChoice
  label: string
}[] = [
  { value: 'expected', label: 'Expected' },
  { value: 'optional', label: 'Optional' },
  { value: 'hidden', label: 'Hidden' },
]

export function VacationSchedulePanel({
  userId,
  habits,
  events,
  referenceDate,
  onChanged,
}: {
  userId: string
  habits: readonly HabitRow[]
  events: readonly CapacityEvent[]
  referenceDate: string
  onChanged: () => void
}) {
  const repository = useMemo(() => createSupabaseCapacityEventRepository(supabase), [])
  const activeEvents = listActiveCapacityEvents(events, referenceDate)
  const scheduledEvents = listScheduledCapacityEvents(events, referenceDate)
  const vacationHabitOptions = useMemo(() => resolveVacationActiveHabitOptions(habits), [habits])

  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [presentationSelection, setPresentationSelection] = useState<
    Record<string, VacationPresentationChoice>
  >(() => buildVacationPresentationSelection(vacationHabitOptions))
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPresentationSelection(buildVacationPresentationSelection(vacationHabitOptions))
  }, [vacationHabitOptions])

  const handleSchedule = async () => {
    setError(null)

    if (!startDate || !endDate) {
      setError('Choose a start and end date for your vacation.')
      return
    }

    if (startDate > endDate) {
      setError('Start date must be on or before end date.')
      return
    }

    setBusy(true)
    try {
      const habitIds = vacationHabitOptions.map((option) => option.habitId)
      const { activeHabitIds, optionalHabitIds } = partitionVacationPresentationSelection(
        presentationSelection,
        habitIds
      )

      await repository.create(
        buildVacationCapacityEventInput({
          userId,
          startDate,
          endDate,
          notes: notes.trim() || undefined,
          activeHabitIds,
          optionalHabitIds,
        })
      )
      setStartDate('')
      setEndDate('')
      setNotes('')
      onChanged()
    } catch (scheduleError) {
      setError(scheduleError instanceof Error ? scheduleError.message : 'Failed to schedule vacation.')
    } finally {
      setBusy(false)
    }
  }

  const handleComplete = async (eventId: string) => {
    setBusy(true)
    setError(null)
    try {
      await repository.update(eventId, userId, {
        status: 'completed',
        completedAt: new Date().toISOString(),
      })
      onChanged()
    } catch (completeError) {
      setError(completeError instanceof Error ? completeError.message : 'Failed to complete event.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {activeEvents.length > 0 ? (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid var(--border)',
            background: 'var(--surface-muted)',
          }}
        >
          <div style={{ fontWeight: 700 }}>Active capacity event</div>
          {activeEvents.map((event) => (
            <div key={event.id} style={{ marginTop: 8, fontSize: 14 }}>
              <div>
                {presentCapacityEventTypeLabel(event.type)} · {formatCapacityEventDateRange(event)}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleComplete(event.id)}
                style={{
                  marginTop: 8,
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid var(--border)',
                  background: 'var(--background)',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                Mark vacation complete
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {scheduledEvents.length > 0 ? (
        <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
          Upcoming:{' '}
          {scheduledEvents
            .map((event) => `${event.title} (${formatCapacityEventDateRange(event)})`)
            .join(' · ')}
        </div>
      ) : null}

      <div style={{ display: 'grid', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Schedule vacation</div>
        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          Start date
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          End date
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>

        <fieldset
          style={{
            margin: 0,
            padding: '10px 12px',
            border: '1px solid var(--border)',
            borderRadius: 10,
            display: 'grid',
            gap: 10,
          }}
        >
          <legend style={{ fontSize: 13, fontWeight: 700, padding: '0 4px' }}>
            Vacation habit presentation
          </legend>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--muted-foreground)', lineHeight: 1.45 }}>
            Expected stays on Remaining Focus. Optional appears in Optional if you have time.
            Hidden is not shown. Dates use your current Habit Day (late-night cutoff applied).
          </p>
          {vacationHabitOptions.map((option) => (
            <div
              key={option.habitId}
              style={{
                display: 'grid',
                gap: 6,
                paddingBottom: 8,
                borderBottom: '1px solid var(--border)',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600 }}>{option.habitName}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {PRESENTATION_CHOICES.map((choice) => (
                  <label
                    key={choice.value}
                    style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                  >
                    <input
                      type="radio"
                      name={`vacation-presentation-${option.habitId}`}
                      checked={
                        (presentationSelection[option.habitId] ?? option.defaultChoice) ===
                        choice.value
                      }
                      onChange={() =>
                        setPresentationSelection((current) => ({
                          ...current,
                          [option.habitId]: choice.value,
                        }))
                      }
                    />
                    {choice.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>

        <label style={{ display: 'grid', gap: 4, fontSize: 13 }}>
          Notes (optional)
          <textarea
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            style={{ resize: 'vertical' }}
          />
        </label>
        {error ? <p style={{ margin: 0, color: '#dc2626', fontSize: 13 }}>{error}</p> : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSchedule()}
          style={{
            justifySelf: 'start',
            padding: '8px 14px',
            borderRadius: 8,
            border: 'none',
            background: 'var(--accent)',
            color: 'white',
            fontWeight: 700,
            cursor: busy ? 'not-allowed' : 'pointer',
          }}
        >
          Schedule vacation
        </button>
      </div>
    </div>
  )
}
