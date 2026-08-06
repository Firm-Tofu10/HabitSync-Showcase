'use client'

import { useMemo, useState } from 'react'

import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import {
  loggingDisclosureButtonStyle,
  loggingPrimaryButtonStyle,
} from '@/components/logging/logging-ui'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { writeDeveloperActivityDay } from '@/lib/aim-training/developer-activity'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import type { CheckoffCompletionOutcome } from '@/lib/habits/checkoff-completion-outcome'
import {
  CHECKOFF_OUTCOME_COPY,
  resolveCheckoffOutcomeQuestion,
} from '@/lib/presentation/checkoff-outcome-presentation'
import {
  presentCheckoffHabitDayLogging,
  type CheckoffHabitDayLoggingPresentation,
} from '@/lib/presentation/checkoff-habit-day-logging'
import { supabase } from '@/lib/supabase'

const noteInputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  fontSize: 14,
  marginTop: 4,
} as const

const secondaryOutcomeButtonStyle = (disabled: boolean) =>
  ({
    ...loggingPrimaryButtonStyle(disabled),
    width: '100%',
    padding: '14px 16px',
    fontSize: 15,
    background: disabled ? 'var(--surface-muted)' : 'var(--background)',
    color: 'var(--foreground)',
    border: '1px solid var(--border)',
  }) as const

/**
 * Level 1 checkoff Outcome Logging — Yes / No answer a binary Habit Day question.
 * Date and notes remain optional disclosures.
 * When today's Habit Day is already answered (or Focus obligation is met), shows status
 * instead of re-prompting — same contract as Dashboard Focus.
 */
export function SimpleCheckoffForm({
  onLogged,
  question,
  platformSummary,
  focusContextReady = true,
  loggingPresentation: loggingPresentationOverride,
}: {
  onLogged?: () => void
  /** Override prompt; defaults from habit name / shared Outcome Logging copy. */
  question?: string
  /** Optional enriched platform summary (period / alternative fulfillment). */
  platformSummary?: HabitPlatformSummary | null
  /** False while Overview is still loading Focus-parity relationship context. */
  focusContextReady?: boolean
  /** Prefer Overview-computed presentation so PageHeader and form stay in sync. */
  loggingPresentation?: CheckoffHabitDayLoggingPresentation
}) {
  const { habit, user, logs, refreshAfterLogMutation } = useHabitContext()
  const {
    defaultPerformedDate,
    calendarTodayDateKey,
    settings,
    presentationReferenceDate: habitDay,
  } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [showDateOptions, setShowDateOptions] = useState(false)
  const [showNote, setShowNote] = useState(false)
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [forcePrompt, setForcePrompt] = useState(false)

  const derivedPresentation: CheckoffHabitDayLoggingPresentation | null = useMemo(() => {
    if (!habit) {
      return null
    }

    return presentCheckoffHabitDayLogging({
      logs,
      referenceDate: performedDate,
      habitName: habit.name,
      archetypeConfig: habit.archetype_config,
      applyFocusObligation: performedDate === habitDay,
      focusContextReady: performedDate === habitDay ? focusContextReady : true,
      platformSummary: performedDate === habitDay ? platformSummary : null,
    })
  }, [habit, logs, performedDate, habitDay, platformSummary, focusContextReady])

  const loggingPresentation =
    performedDate === habitDay && loggingPresentationOverride
      ? loggingPresentationOverride
      : derivedPresentation

  if (!habit || !user) {
    return null
  }

  const prompt = question ?? resolveCheckoffOutcomeQuestion(habit.name)
  const showOutcomePrompt = forcePrompt || (loggingPresentation?.showOutcomePrompt ?? true)

  const logOutcome = async (completionOutcome: CheckoffCompletionOutcome) => {
    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeDeveloperActivityDay(supabase, {
        userId: user.id,
        habitId: habit.id,
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        note: showNote ? note : '',
        sessionContext: resolveForLog(habit.id, performedDate),
        completionOutcome,
      })
      if (showNote) {
        setNote('')
      }
      await refreshAfterLogMutation()
      setForcePrompt(false)
      setSuccess(CHECKOFF_OUTCOME_COPY.outcomeRecorded)
      onLogged?.()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to log checkoff')
    } finally {
      setSubmitting(false)
    }
  }

  if (!showOutcomePrompt && loggingPresentation) {
    return (
      <div style={{ display: 'grid', gap: 12, maxWidth: 400 }}>
        <div
          style={{
            padding: '14px 16px',
            borderRadius: 8,
            border: '1px solid var(--border)',
            background: 'var(--surface-muted)',
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--foreground)' }}>
            {loggingPresentation.statusTitle}
          </div>
          {loggingPresentation.statusDetail ? (
            <div
              style={{
                marginTop: 6,
                fontSize: 13,
                fontWeight: 400,
                lineHeight: 1.45,
                color: 'var(--muted-foreground)',
              }}
            >
              {loggingPresentation.statusDetail}
            </div>
          ) : null}
        </div>

        {loggingPresentation.statusKind !== 'pending_focus_context' ? (
          <button
            type="button"
            onClick={() => setForcePrompt(true)}
            disabled={submitting}
            style={{
              ...loggingDisclosureButtonStyle,
              cursor: submitting ? 'not-allowed' : 'pointer',
            }}
          >
            {loggingPresentation.dayOutcome ? 'Change answer' : 'Record this habit anyway'}
          </button>
        ) : null}

        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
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
        </div>

        {showDateOptions ? (
          <LogPerformedDateField
            value={performedDate}
            onChange={(next) => {
              setForcePrompt(false)
              setPerformedDate(next)
            }}
            calendarTodayDateKey={calendarTodayDateKey}
            timeSettings={settings}
            disabled={submitting}
            id={`checkoff-${habit.id}-performed-date`}
          />
        ) : null}

        <LogSuccessMessage message={success} />
        <LogErrorMessage message={error} />
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 12, maxWidth: 360 }}>
      <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--foreground)' }}>{prompt}</div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <button
          type="button"
          disabled={submitting}
          onClick={() => void logOutcome('yes')}
          style={{
            ...loggingPrimaryButtonStyle(submitting),
            width: '100%',
            padding: '14px 16px',
            fontSize: 15,
          }}
        >
          {submitting ? 'Saving…' : CHECKOFF_OUTCOME_COPY.yes}
        </button>
        <button
          type="button"
          disabled={submitting}
          onClick={() => void logOutcome('no')}
          style={secondaryOutcomeButtonStyle(submitting)}
        >
          {submitting ? 'Saving…' : CHECKOFF_OUTCOME_COPY.no}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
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
        <button
          type="button"
          onClick={() => setShowNote((open) => !open)}
          disabled={submitting}
          style={{
            ...loggingDisclosureButtonStyle,
            cursor: submitting ? 'not-allowed' : 'pointer',
          }}
        >
          {showNote ? 'Hide note' : 'Add note'}
        </button>
      </div>

      {showDateOptions ? (
        <LogPerformedDateField
          value={performedDate}
          onChange={setPerformedDate}
          calendarTodayDateKey={calendarTodayDateKey}
          timeSettings={settings}
          disabled={submitting}
          id={`checkoff-${habit.id}-performed-date`}
        />
      ) : null}

      {showNote ? (
        <div>
          <label htmlFor={`checkoff-${habit.id}-note`} style={{ fontSize: 13, fontWeight: 600 }}>
            Note
          </label>
          <input
            id={`checkoff-${habit.id}-note`}
            type="text"
            value={note}
            disabled={submitting}
            placeholder="Optional context"
            onChange={(event) => setNote(event.target.value)}
            style={noteInputStyle}
          />
        </div>
      ) : null}

      <LogSuccessMessage message={success} />
      <LogErrorMessage message={error} />
    </div>
  )
}
