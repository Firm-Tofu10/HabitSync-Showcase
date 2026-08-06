'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import {
  loggingDisclosureButtonStyle,
  loggingPrimaryButtonStyle,
} from '@/components/logging/logging-ui'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { ContentPanel } from '@/components/layout/ContentPanel'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { writeManualAimSession } from '@/lib/aim-training/manual-session'
import { habitSectionPath } from '@/lib/navigation/habit-routes'
import {
  readAimManualDefaults,
  rememberAimManualDefaults,
  type AimManualDefaults,
} from '@/lib/presentation/logging-preferences'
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

export function AimQuickLogForm({ onLogged }: { onLogged?: () => void }) {
  const { user, habit, habitId, refreshAfterLogMutation } = useHabitContext()
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [showCustomize, setShowCustomize] = useState(false)
  const [showDateOptions, setShowDateOptions] = useState(false)
  const [defaults, setDefaults] = useState<AimManualDefaults>(() =>
    habit ? readAimManualDefaults(habit.id) : readAimManualDefaults('unknown')
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const importPath = useMemo(
    () => (habitId ? habitSectionPath(habitId, 'import') : '#'),
    [habitId]
  )

  if (!user || !habit) {
    return null
  }

  const logSession = async () => {
    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeManualAimSession(supabase, {
        userId: user.id,
        habitId: habit.id,
        scenarioName: defaults.scenario,
        accuracy: Number(defaults.accuracy),
        score: Number(defaults.score),
        kills: Number(defaults.kills),
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        sessionContext: resolveForLog(habit.id, performedDate),
      })
      rememberAimManualDefaults(habit.id, defaults)
      await refreshAfterLogMutation()
      setSuccess('Session logged')
      onLogged?.()
    } catch (logError) {
      setError(logError instanceof Error ? logError.message : 'Failed to log session')
    } finally {
      setSubmitting(false)
    }
  }

  const updateDefault = (field: keyof AimManualDefaults, value: string) => {
    setDefaults((current) => ({ ...current, [field]: value }))
  }

  return (
    <ContentPanel
      title="Log session"
      description="Quick manual entry — import CSV when available for full fidelity."
    >
      <button
        type="button"
        disabled={submitting}
        onClick={() => void logSession()}
        style={{
          ...loggingPrimaryButtonStyle(submitting),
          width: '100%',
          maxWidth: 360,
          padding: '14px 16px',
        }}
      >
        {submitting ? 'Logging…' : `Log session (${defaults.scenario})`}
      </button>

      <div style={{ marginTop: 12, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setShowCustomize((open) => !open)}
          style={loggingDisclosureButtonStyle}
        >
          {showCustomize ? 'Hide details' : 'Customize metrics'}
        </button>
        <button
          type="button"
          onClick={() => setShowDateOptions((open) => !open)}
          style={loggingDisclosureButtonStyle}
        >
          {showDateOptions ? 'Hide date options' : 'Different day?'}
        </button>
        <Link href={importPath} style={{ fontSize: 13, color: 'var(--accent)' }}>
          Import CSV
        </Link>
      </div>

      {showCustomize ? (
        <div style={{ marginTop: 12, display: 'grid', gap: 10, maxWidth: 360 }}>
          <div>
            <label htmlFor="aim-quick-scenario" style={{ fontSize: 13, fontWeight: 600 }}>
              Scenario
            </label>
            <input
              id="aim-quick-scenario"
              type="text"
              value={defaults.scenario}
              disabled={submitting}
              onChange={(event) => updateDefault('scenario', event.target.value)}
              style={inputStyle}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
            <div>
              <label htmlFor="aim-quick-accuracy" style={{ fontSize: 12, fontWeight: 600 }}>
                Accuracy
              </label>
              <input
                id="aim-quick-accuracy"
                type="number"
                value={defaults.accuracy}
                disabled={submitting}
                onChange={(event) => updateDefault('accuracy', event.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="aim-quick-score" style={{ fontSize: 12, fontWeight: 600 }}>
                Score
              </label>
              <input
                id="aim-quick-score"
                type="number"
                value={defaults.score}
                disabled={submitting}
                onChange={(event) => updateDefault('score', event.target.value)}
                style={inputStyle}
              />
            </div>
            <div>
              <label htmlFor="aim-quick-kills" style={{ fontSize: 12, fontWeight: 600 }}>
                Kills
              </label>
              <input
                id="aim-quick-kills"
                type="number"
                value={defaults.kills}
                disabled={submitting}
                onChange={(event) => updateDefault('kills', event.target.value)}
                style={inputStyle}
              />
            </div>
          </div>
        </div>
      ) : null}

      {showDateOptions ? (
        <div style={{ marginTop: 12, maxWidth: 280 }}>
          <LogPerformedDateField
            value={performedDate}
            onChange={setPerformedDate}
            calendarTodayDateKey={calendarTodayDateKey}
            timeSettings={settings}
            disabled={submitting}
            id="aim-quick-performed-date"
          />
        </div>
      ) : null}

      <LogSuccessMessage message={success} />
      <LogErrorMessage message={error} />
    </ContentPanel>
  )
}
