'use client'

import { useState } from 'react'

import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import { loggingPrimaryButtonStyle } from '@/components/logging/logging-ui'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { writeDeveloperActivityDay } from '@/lib/aim-training/developer-activity'
import { CHECKOFF_OUTCOME_COPY } from '@/lib/presentation/checkoff-outcome-presentation'
import { PRESENTATION_TERMINOLOGY } from '@/lib/presentation/terminology'
import { supabase } from '@/lib/supabase'

const notTodayButtonStyle = (disabled: boolean) =>
  ({
    ...loggingPrimaryButtonStyle(disabled),
    width: '100%',
    padding: '10px 14px',
    fontSize: 13,
    fontWeight: 600,
    background: disabled ? 'var(--surface-muted)' : 'var(--background)',
    color: 'var(--foreground)',
    border: '1px solid var(--border)',
  }) as const

/**
 * Platform Not Today control — reuses Outcome Logging (`completionOutcome: 'no'`).
 * Does not create activity evidence for quantitative / study / aim pipelines.
 */
export function NotTodayOutcomeControl({
  onLogged,
  compact = false,
}: {
  onLogged?: () => void
  compact?: boolean
}) {
  const { habit, user, refreshAfterLogMutation } = useHabitContext()
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const recordNotToday = async () => {
    if (!user || !habit) {
      setError('Sign in to record today’s outcome.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeDeveloperActivityDay(supabase, {
        userId: user.id,
        habitId: habit.id,
        performedDate: defaultPerformedDate,
        calendarTodayDateKey,
        timeSettings: settings,
        completionOutcome: 'no',
        sessionContext: resolveForLog(habit.id, defaultPerformedDate),
      })
      await refreshAfterLogMutation()
      setSuccess(CHECKOFF_OUTCOME_COPY.outcomeRecorded)
      onLogged?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record Not Today.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ display: 'grid', gap: compact ? 6 : 8 }}>
      {!compact ? (
        <p style={{ margin: 0, fontSize: 12, lineHeight: 1.4, color: 'var(--muted-foreground)' }}>
          Resolve today’s Focus obligation without logging activity.
        </p>
      ) : null}
      <button
        type="button"
        disabled={submitting || !user || !habit}
        onClick={() => void recordNotToday()}
        style={notTodayButtonStyle(submitting || !user || !habit)}
      >
        {submitting ? 'Saving…' : PRESENTATION_TERMINOLOGY.notToday}
      </button>
      <LogErrorMessage message={error} />
      <LogSuccessMessage message={success} />
    </div>
  )
}
