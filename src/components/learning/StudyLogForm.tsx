'use client'

import { useMemo, useState } from 'react'

import { CompactStructuredLogger } from '@/components/logging/CompactStructuredLogger'
import type { CompactStructuredLoggerValues } from '@/components/logging/compact-structured-logger.types'
import { LogErrorMessage, LogSuccessMessage } from '@/components/logging/LogFeedback'
import { loggingDisclosureButtonStyle, loggingPrimaryButtonStyle } from '@/components/logging/logging-ui'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { resolveDefaultRecommendedLearningProgressUnitForName } from '@/lib/archetypes/learning-progress-defaults'
import {
  parseLearningProgressAmount,
  resolveHabitRecommendedLearningProgressUnit,
} from '@/lib/archetypes/learning-progress'
import {
  buildLearningStudyLogPrimaryFields,
  formatStudyDurationValidationError,
  LEARNING_STUDY_LOG_ADVANCED_FIELDS,
  LEARNING_STUDY_LOG_DEFAULTS,
  parseStudyDurationMinutes,
  resolveDefaultStudyTopic,
  resolveLearningMetricIds,
  resolveLearningQuickSessionPresets,
  writeStudySession,
} from '@/lib/learning'
import {
  readRememberedStudyDuration,
  rememberStudyDuration,
} from '@/lib/presentation/logging-preferences'
import { supabase } from '@/lib/supabase'

function buildInitialValues(habitId: string): CompactStructuredLoggerValues {
  return {
    ...LEARNING_STUDY_LOG_DEFAULTS,
    duration: readRememberedStudyDuration(habitId, LEARNING_STUDY_LOG_DEFAULTS.duration),
  }
}

export function StudyLogForm({ onLogged }: { onLogged?: () => void }) {
  const { user, habit, metrics, refreshAfterLogMutation } = useHabitContext()
  const [values, setValues] = useState<CompactStructuredLoggerValues>(() =>
    habit ? buildInitialValues(habit.id) : { ...LEARNING_STUDY_LOG_DEFAULTS }
  )
  const [showDateOptions, setShowDateOptions] = useState(false)
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const metricIds = resolveLearningMetricIds(metrics)
  const recommendedProgressUnit = useMemo(() => {
    if (!habit) {
      return null
    }

    return resolveHabitRecommendedLearningProgressUnit(
      'learning',
      habit.archetype_config,
      resolveDefaultRecommendedLearningProgressUnitForName(habit.name)
    )
  }, [habit])

  const primaryFields = useMemo(
    () => buildLearningStudyLogPrimaryFields(recommendedProgressUnit),
    [recommendedProgressUnit]
  )

  const quickPresets = useMemo(
    () => (habit ? resolveLearningQuickSessionPresets(habit.name) : []),
    [habit]
  )

  const handleChange = (fieldId: string, value: string | number | boolean) => {
    setValues((current) => ({ ...current, [fieldId]: value }))
  }

  const submitSession = async (input: {
    durationMinutes: number
    topic: string
    values: CompactStructuredLoggerValues
  }) => {
    if (!user || !habit || !metricIds) {
      setError('Study Time metric is not configured for this habit.')
      return
    }

    const progressAmount = recommendedProgressUnit
      ? parseLearningProgressAmount(input.values.progressAmount)
      : null
    if (
      recommendedProgressUnit &&
      input.values.progressAmount !== '' &&
      input.values.progressAmount !== null &&
      input.values.progressAmount !== undefined &&
      progressAmount === null
    ) {
      setError(`Enter a valid ${recommendedProgressUnit.toLowerCase()} count between 1 and 9999.`)
      return
    }

    const difficultyValue = Number(input.values.difficulty)
    const difficulty =
      Number.isFinite(difficultyValue) && difficultyValue >= 1 && difficultyValue <= 5
        ? difficultyValue
        : undefined

    setSubmitting(true)
    setError(null)
    setSuccess(null)

    try {
      await writeStudySession(supabase, {
        userId: user.id,
        habitId: habit.id,
        topic: input.topic,
        durationMinutes: input.durationMinutes,
        topicCategory: String(input.values.topicCategory),
        lessonCompleted: input.values.lessonCompleted === true,
        projectWork: input.values.projectWork === true,
        difficulty,
        notes: String(input.values.notes ?? '').trim() || undefined,
        progressUnit: progressAmount ? recommendedProgressUnit ?? undefined : undefined,
        progressAmount: progressAmount ?? undefined,
        metricIds,
        performedDate,
        calendarTodayDateKey,
        referenceDate: calendarTodayDateKey,
        timeSettings: settings,
        sessionContext: resolveForLog(habit.id, performedDate),
      })
      await refreshAfterLogMutation()
      rememberStudyDuration(habit.id, String(input.durationMinutes))
      setValues(buildInitialValues(habit.id))
      setSuccess(`Logged ${input.durationMinutes} min`)
      onLogged?.()
    } catch (logError) {
      setError(logError instanceof Error ? logError.message : 'Failed to log study')
    } finally {
      setSubmitting(false)
    }
  }

  const logSession = async () => {
    const durationMinutes = parseStudyDurationMinutes(values.duration)
    if (durationMinutes === null) {
      setError(formatStudyDurationValidationError())
      return
    }

    const sessionTopic =
      String(values.topic ?? '').trim() || resolveDefaultStudyTopic(habit?.name ?? 'Study session')

    await submitSession({ durationMinutes, topic: sessionTopic, values })
  }

  const logQuickPreset = async (durationMinutes: number) => {
    if (!habit) {
      return
    }

    await submitSession({
      durationMinutes,
      topic: resolveDefaultStudyTopic(habit.name),
      values,
    })
  }

  return (
    <div>
      {quickPresets.length > 0 ? (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--muted-foreground)' }}>
            Quick log
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {quickPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={submitting || !metricIds}
                onClick={() => void logQuickPreset(preset.durationMinutes)}
                style={loggingPrimaryButtonStyle(submitting || !metricIds)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <CompactStructuredLogger
        id="learning-compact-structured-logger"
        title="Study block"
        fields={primaryFields}
        advancedFields={LEARNING_STUDY_LOG_ADVANCED_FIELDS}
        values={values}
        onChange={handleChange}
        onSubmit={logSession}
        submitLabel="Log study"
        advancedLabel="More options"
        disabled={!metricIds}
        submitting={submitting}
        footer={
          <div>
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
                  id="learning-performed-date"
                />
              </div>
            ) : null}
          </div>
        }
      />

      <LogSuccessMessage message={success} />
      <LogErrorMessage message={error} />
    </div>
  )
}
