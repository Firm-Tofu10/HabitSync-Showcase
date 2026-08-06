'use client'

import { useState, type FormEvent } from 'react'

import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { writeDeveloperActivityDay } from '@/lib/aim-training/developer-activity'
import { supabase } from '@/lib/supabase'

const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  marginTop: 4,
} as const

/**
 * Development-only helper for filling streak gaps while testing.
 * Renders nothing in production builds.
 */
export function DeveloperActivityDayForm({ onLogged }: { onLogged?: () => void }) {
  const { habit, user, refreshAfterLogMutation } = useHabitContext()
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (process.env.NODE_ENV !== 'development') {
    return null
  }

  if (!habit || !user) {
    return null
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setError(null)

    try {
      await writeDeveloperActivityDay(supabase, {
        userId: user.id,
        habitId: habit.id,
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        note,
        sessionContext: resolveForLog(habit.id, performedDate),
      })
      setNote('')
      await refreshAfterLogMutation()
      onLogged?.()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to add activity day')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      style={{
        marginTop: 16,
        padding: 16,
        borderRadius: 8,
        border: '1px dashed var(--warning-border, #d97706)',
        background: 'var(--surface-muted)',
      }}
    >
      <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Developer: Add Activity Day</div>
      <p style={{ margin: '0 0 12px', fontSize: 12, color: 'var(--muted-foreground)' }}>
        Counts toward streaks and the consistency calendar only. No score, accuracy, or performance
        metrics.
      </p>

      <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
        <LogPerformedDateField
          value={performedDate}
          onChange={setPerformedDate}
          calendarTodayDateKey={calendarTodayDateKey}
          timeSettings={settings}
          disabled={submitting}
          id="developer-activity-date"
        />

        <div>
          <label htmlFor="developer-activity-note" style={{ fontSize: 13, fontWeight: 600 }}>
            Note (optional)
          </label>
          <input
            id="developer-activity-note"
            type="text"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            disabled={submitting}
            placeholder="e.g. streak gap fill"
            style={inputStyle}
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: 'none',
            background: submitting ? 'var(--button-disabled)' : 'var(--accent)',
            color: 'white',
            fontWeight: 600,
            cursor: submitting ? 'not-allowed' : 'pointer',
            justifySelf: 'start',
          }}
        >
          {submitting ? 'Saving…' : 'Add Activity Day'}
        </button>
      </div>

      {error && (
        <p style={{ margin: '12px 0 0', fontSize: 13, color: 'var(--error-foreground)' }}>{error}</p>
      )}
    </form>
  )
}
