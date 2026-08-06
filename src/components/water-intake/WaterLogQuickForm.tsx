'use client'

import { useState } from 'react'

import { SteppedQuickLogger } from '@/components/logging/SteppedQuickLogger'
import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import { loggingDisclosureButtonStyle } from '@/components/logging/logging-ui'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { supabase } from '@/lib/supabase'
import { resolveWaterIntakeMetricId, writeWaterIntakeLog } from '@/lib/water-intake'
import { WATER_STEPPED_QUICK_LOG_STEPS_OZ } from '@/lib/water-intake/quick-log-steps'

export function WaterLogQuickForm({
  onLogged,
  inline = false,
}: {
  onLogged?: () => void
  /** Dashboard embed — skip internal SteppedQuickLogger collapse. */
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

  const metricId = resolveWaterIntakeMetricId(metrics)

  const logAmount = async (amountOz: number) => {
    if (!user || !habit || !metricId) {
      setError('Water Intake metric is not configured for this habit.')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeWaterIntakeLog(supabase, {
        userId: user.id,
        habitId: habit.id,
        amountOz,
        waterIntakeMetricId: metricId,
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        sessionContext: resolveForLog(habit.id, performedDate),
      })
      await refreshAfterLogMutation()
      setSuccess(`Logged ${amountOz} oz`)
      onLogged?.()
    } catch (logError) {
      setError(logError instanceof Error ? logError.message : 'Failed to log water intake')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <SteppedQuickLogger
        id="water-stepped-quick-logger"
        question="How much water did you drink?"
        steps={WATER_STEPPED_QUICK_LOG_STEPS_OZ}
        unit="oz"
        collapsedLabel="Log water"
        defaultExpanded
        inline={inline}
        disabled={!metricId}
        submitting={submitting}
        onSelect={logAmount}
      />

      <div style={{ marginTop: 12 }}>
        <button
          type="button"
          onClick={() => setShowDateOptions((open) => !open)}
          style={loggingDisclosureButtonStyle}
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
              id="water-performed-date"
            />
          </div>
        ) : null}
      </div>

      <LogSuccessMessage message={success} />
      <LogErrorMessage message={error} />
    </div>
  )
}
