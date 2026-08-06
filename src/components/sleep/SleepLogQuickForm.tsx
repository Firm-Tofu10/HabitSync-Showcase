'use client'

import { useState } from 'react'

import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import { SteppedQuickLogger } from '@/components/logging/SteppedQuickLogger'
import { loggingDisclosureButtonStyle } from '@/components/logging/logging-ui'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { supabase } from '@/lib/supabase'
import {
  resolveSleepDurationMetricId,
  writeSleepLog,
} from '@/lib/sleep'
import { SLEEP_STEPPED_QUICK_LOG_HOURS } from '@/lib/sleep/quick-log-steps'

export function SleepLogQuickForm({
  onLogged,
  inline = false,
}: {
  onLogged?: () => void
  inline?: boolean
}) {
  const { user, habit, metrics, refreshAfterLogMutation } = useHabitContext()
  const [showDateOptions, setShowDateOptions] = useState(false)
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const metricId = resolveSleepDurationMetricId(metrics)

  const logHours = async (durationHours: number) => {
    if (!user || !habit || !metricId) {
      setError('Sleep Duration metric is not configured for this habit.')
      return
    }

    if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 24) {
      setError('Enter sleep hours between 0 and 24.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeSleepLog(supabase, {
        userId: user.id,
        habitId: habit.id,
        durationHours,
        sleepDurationMetricId: metricId,
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        sessionContext: resolveForLog(habit.id, performedDate),
      })
      await refreshAfterLogMutation()
      setSuccess(`Logged ${durationHours}h`)
      onLogged?.()
    } catch (logError) {
      setError(logError instanceof Error ? logError.message : 'Failed to log sleep')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <SteppedQuickLogger
        id="sleep-stepped-quick-logger"
        question="How many hours did you sleep?"
        steps={SLEEP_STEPPED_QUICK_LOG_HOURS}
        unit="h"
        collapsedLabel="Log sleep"
        defaultExpanded
        inline={inline}
        disabled={!metricId}
        submitting={submitting}
        onSelect={logHours}
      />

      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          onClick={() => setShowDateOptions((open) => !open)}
          disabled={submitting}
          style={{
            ...loggingDisclosureButtonStyle,
            cursor: submitting ? 'not-allowed' : 'pointer',
          }}
        >
          {showDateOptions ? 'Hide date options' : 'Different day?'}
        </button>
        {showDateOptions ? (
          <div style={{ marginTop: 8, maxWidth: 280 }}>
            <LogPerformedDateField
              value={performedDate}
              onChange={setPerformedDate}
              calendarTodayDateKey={calendarTodayDateKey}
              timeSettings={settings}
              disabled={submitting}
              id="sleep-performed-date"
            />
          </div>
        ) : null}
      </div>

      <LogSuccessMessage message={success} />
      <LogErrorMessage message={error} />
    </div>
  )
}
