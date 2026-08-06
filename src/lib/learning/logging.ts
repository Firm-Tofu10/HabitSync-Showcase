import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database, Json } from '@/lib/database.types'
import type { UserTimeSettings } from '@/lib/logs'
import {
  resolveLoggedAt,
  resolvePerformedAt,
  resolvePerformedDateKey,
  validateLoggingPerformedDate,
} from '@/lib/logs'

import {
  LOG_PROGRESS_AMOUNT_METADATA_KEY,
  LOG_PROGRESS_UNIT_METADATA_KEY,
} from '@/lib/archetypes/learning-progress'
import { resolveHabitWeeklyStudyGoalMinutes } from '@/lib/habits/habit-expectation-progress'
import {
  mergeLogMetadataWithSessionContext,
  type SessionContext,
} from '@/lib/capacity/session-context'

import { LEARNING_LOG_SOURCE, LEARNING_METRIC_NAMES } from './constants'
import type { StudySessionEntry, StudyTopicCategoryId } from './types'

type MetricNameRow = { id: string; name: string }
type MetricGoalRow = { name: string; target: number | null }

export type StudySessionMetadata = {
  entryType: 'learning_session'
  topic: string
  topicCategory?: StudyTopicCategoryId
  durationMinutes: number
  lessonCompleted?: boolean
  projectWork?: boolean
  difficulty?: number
  notes?: string
  quizScore?: number
  retentionScore?: number
  progressUnit?: string
  progressAmount?: number
}

export type LearningLogRow = {
  id: string
  date: string | null
  source: string
  session_timestamp: string | null
  created_at: string | null
  metadata: Json | null
  log_entries?: Array<{
    value: number
    metrics: { name: string } | null
  }> | null
}

export type WriteStudySessionInput = {
  userId: string
  habitId: string
  topic: string
  durationMinutes: number
  topicCategory?: StudyTopicCategoryId
  lessonCompleted?: boolean
  projectWork?: boolean
  difficulty?: number
  notes?: string
  quizScore?: number
  retentionScore?: number
  progressUnit?: string
  progressAmount?: number
  metricIds: {
    studyTime: string
    lessons?: string | null
    projects?: string | null
    quiz?: string | null
    retention?: string | null
  }
  date?: string
  /** Performed calendar day (YYYY-MM-DD). Defaults to today. */
  performedDate?: string
  /** Calendar today in the user's home timezone — validation max anchor. */
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
  timeSettings?: UserTimeSettings
  sessionContext?: SessionContext
}

function parseMetadata(metadata: Json | null): StudySessionMetadata | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }
  const record = metadata as Record<string, unknown>
  if (record.entryType !== 'learning_session') {
    return null
  }
  const topic = typeof record.topic === 'string' ? record.topic : ''
  const durationMinutes =
    typeof record.durationMinutes === 'number' ? record.durationMinutes : 0
  if (!topic || durationMinutes <= 0) {
    return null
  }
  return {
    entryType: 'learning_session',
    topic,
    topicCategory:
      typeof record.topicCategory === 'string' ? record.topicCategory : undefined,
    durationMinutes,
    lessonCompleted: record.lessonCompleted === true,
    projectWork: record.projectWork === true,
    difficulty: typeof record.difficulty === 'number' ? record.difficulty : undefined,
    notes: typeof record.notes === 'string' ? record.notes : undefined,
    quizScore: typeof record.quizScore === 'number' ? record.quizScore : undefined,
    retentionScore:
      typeof record.retentionScore === 'number' ? record.retentionScore : undefined,
    progressUnit:
      typeof record[LOG_PROGRESS_UNIT_METADATA_KEY] === 'string'
        ? record[LOG_PROGRESS_UNIT_METADATA_KEY]
        : typeof record.progressUnit === 'string'
          ? record.progressUnit
          : undefined,
    progressAmount:
      typeof record[LOG_PROGRESS_AMOUNT_METADATA_KEY] === 'number'
        ? record[LOG_PROGRESS_AMOUNT_METADATA_KEY]
        : typeof record.progressAmount === 'number'
          ? record.progressAmount
          : undefined,
  }
}

export function parseStudySessions(rows: LearningLogRow[]): StudySessionEntry[] {
  const sessions: StudySessionEntry[] = []

  for (const row of rows) {
    const performedDateKey = resolvePerformedDateKey(row)
    const performedAt = resolvePerformedAt(row)
    if (!performedDateKey || !performedAt) {
      continue
    }

    const loggedAt = resolveLoggedAt(row)

    const metadata = parseMetadata(row.metadata)
    if (metadata) {
      sessions.push({
        logId: row.id,
        date: performedDateKey,
        performedAt,
        loggedAt,
        durationMinutes: metadata.durationMinutes,
        topic: metadata.topic,
        topicCategory: metadata.topicCategory,
        lessonCompleted: metadata.lessonCompleted ?? false,
        projectWork: metadata.projectWork ?? false,
        difficulty: metadata.difficulty,
        notes: metadata.notes,
        quizScore: metadata.quizScore,
        retentionScore: metadata.retentionScore,
        progressUnit: metadata.progressUnit,
        progressAmount: metadata.progressAmount,
      })
      continue
    }

    const studyMinutes = (row.log_entries ?? []).find(
      (entry) => entry.metrics?.name === LEARNING_METRIC_NAMES.STUDY_TIME
    )?.value

    if (studyMinutes && studyMinutes > 0) {
      sessions.push({
        logId: row.id,
        date: performedDateKey,
        performedAt,
        loggedAt,
        durationMinutes: studyMinutes,
        topic: 'Study session',
        lessonCompleted: false,
        projectWork: false,
      })
    }
  }

  return sessions.sort((left, right) => {
    const leftTime = left.loggedAt ?? left.performedAt
    const rightTime = right.loggedAt ?? right.performedAt
    return rightTime.localeCompare(leftTime)
  })
}

export function resolveLearningMetricIds(
  metrics: MetricNameRow[]
): WriteStudySessionInput['metricIds'] | null {
  const studyTime = metrics.find((m) => m.name === LEARNING_METRIC_NAMES.STUDY_TIME)?.id
  if (!studyTime) {
    return null
  }
  return {
    studyTime,
    lessons: metrics.find((m) => m.name === LEARNING_METRIC_NAMES.LESSONS)?.id ?? null,
    projects: metrics.find((m) => m.name === LEARNING_METRIC_NAMES.PROJECTS)?.id ?? null,
    quiz: metrics.find((m) => m.name === LEARNING_METRIC_NAMES.QUIZ)?.id ?? null,
    retention: metrics.find((m) => m.name === LEARNING_METRIC_NAMES.RETENTION)?.id ?? null,
  }
}

export function resolveWeeklyStudyGoalMinutes(input: {
  habitName: string
  archetypeConfig: unknown
}): number {
  return resolveHabitWeeklyStudyGoalMinutes(input)
}

export {
  computeExpectationProgressPercent,
  computeExpectationProgressPresentation,
  expectationToWeeklyStudyMinutes,
  resolveHabitWeeklyStudyGoalMinutes,
  type ExpectationProgressPresentation,
} from '@/lib/habits/habit-expectation-progress'

const LEARNING_LOG_SELECT = `
  id,
  date,
  source,
  session_timestamp,
  created_at,
  metadata,
  log_entries (
    value,
    metrics ( name )
  )
`

export async function fetchStudySessions(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<StudySessionEntry[]> {
  const { data, error } = await supabase
    .from('logs')
    .select(LEARNING_LOG_SELECT)
    .eq('habit_id', habitId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to fetch study sessions: ${error.message}`)
  }

  return parseStudySessions((data as LearningLogRow[] | null) ?? [])
}

export async function writeStudySession(
  supabase: SupabaseClient<Database>,
  input: WriteStudySessionInput
): Promise<string> {
  const {
    userId,
    habitId,
    topic,
    durationMinutes,
    topicCategory,
    lessonCompleted,
    projectWork,
    difficulty,
    notes,
    quizScore,
    retentionScore,
    progressUnit,
    progressAmount,
    metricIds,
    date,
    performedDate,
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
    sessionContext,
  } = input

  if (!topic.trim() || !Number.isFinite(durationMinutes) || durationMinutes <= 0) {
    throw new Error('Topic and positive duration are required')
  }

  const { performedDateKey, performedAt } = validateLoggingPerformedDate({
    performedDateKey: performedDate ?? date ?? calendarTodayDateKey ?? referenceDate ?? '',
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
  })

  const metadata = mergeLogMetadataWithSessionContext(
    {
      entryType: 'learning_session',
      topic: topic.trim(),
      topicCategory,
      durationMinutes,
      lessonCompleted: lessonCompleted ?? false,
      projectWork: projectWork ?? false,
      difficulty,
      notes: notes?.trim() || undefined,
      quizScore,
      retentionScore,
      ...(progressUnit?.trim() && progressAmount !== undefined && progressAmount > 0
        ? {
            progressUnit: progressUnit.trim(),
            progressAmount,
          }
        : {}),
    } satisfies StudySessionMetadata,
    sessionContext
  )

  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .insert({
      user_id: userId,
      habit_id: habitId,
      date: performedDateKey,
      session_timestamp: performedAt,
      source: LEARNING_LOG_SOURCE,
      metadata: metadata as unknown as Json,
    })
    .select('id')
    .single()

  if (logError || !logRow) {
    throw new Error(`Failed to insert study log: ${logError?.message ?? 'no row'}`)
  }

  const entryRows: Array<{ log_id: string; metric_id: string; value: number }> = [
    { log_id: logRow.id, metric_id: metricIds.studyTime, value: durationMinutes },
  ]

  if (lessonCompleted && metricIds.lessons) {
    entryRows.push({ log_id: logRow.id, metric_id: metricIds.lessons, value: 1 })
  }
  if (projectWork && metricIds.projects) {
    entryRows.push({ log_id: logRow.id, metric_id: metricIds.projects, value: 1 })
  }
  if (quizScore !== undefined && metricIds.quiz) {
    entryRows.push({ log_id: logRow.id, metric_id: metricIds.quiz, value: quizScore })
  }
  if (retentionScore !== undefined && metricIds.retention) {
    entryRows.push({ log_id: logRow.id, metric_id: metricIds.retention, value: retentionScore })
  }

  const { error: entryError } = await supabase.from('log_entries').insert(entryRows)

  if (entryError) {
    await supabase.from('logs').delete().eq('id', logRow.id)
    throw new Error(`Failed to insert study log entries: ${entryError.message}`)
  }

  return logRow.id
}
