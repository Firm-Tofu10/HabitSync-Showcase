import type { SupabaseClient } from '@supabase/supabase-js'

import {
  mergeLogMetadataWithSessionContext,
  type SessionContext,
} from '@/lib/capacity/session-context'
import type { Database, Json } from '@/lib/database.types'
import type { UserTimeSettings } from '@/lib/logs'
import {
  resolveLoggedAt,
  resolvePerformedAt,
  resolvePerformedDateKey,
  validateLoggingPerformedDate,
} from '@/lib/logs'

import {
  SLEEP_CONFIDENCE_VALUES,
  SLEEP_LOG_ENTRY_TYPE,
  SLEEP_LOG_SOURCE,
  SLEEP_METRIC_NAMES,
} from './constants'
import type { SleepEntry, SleepLogMetadata } from './types'

type MetricNameRow = { id: string; name: string }

export type SleepLogRow = {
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

export type WriteSleepLogInput = {
  userId: string
  habitId: string
  durationHours: number
  sleepDurationMetricId: string
  performedDate?: string
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
  timeSettings?: UserTimeSettings
  sessionContext?: SessionContext
  confidence?: SleepLogMetadata['confidence']
  initializationSource?: string
}

function readMetadataDuration(metadata: Json | null): number | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }

  const record = metadata as Record<string, unknown>
  const value = record.sleepDurationHours
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readMetadataString(metadata: Json | null, key: string): string | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }

  const value = (metadata as Record<string, unknown>)[key]
  return typeof value === 'string' ? value : null
}

export function buildSleepLogMetadata(input: {
  durationHours: number
  confidence?: SleepLogMetadata['confidence']
  initializationSource?: string
}): SleepLogMetadata {
  return {
    entryType: SLEEP_LOG_ENTRY_TYPE,
    sleepDurationHours: input.durationHours,
    ...(input.confidence ? { confidence: input.confidence } : {}),
    ...(input.initializationSource ? { initializationSource: input.initializationSource } : {}),
  }
}

export function parseSleepEntries(rows: SleepLogRow[]): SleepEntry[] {
  const entries: SleepEntry[] = []

  for (const row of rows) {
    const performedDateKey = resolvePerformedDateKey(row)
    const performedAt = resolvePerformedAt(row)
    if (!performedDateKey || !performedAt) {
      continue
    }

    const loggedAt = resolveLoggedAt(row)

    const fromEntries = (row.log_entries ?? [])
      .filter((entry) => entry.metrics?.name === SLEEP_METRIC_NAMES.DURATION)
      .map((entry) => entry.value)
      .filter((value) => Number.isFinite(value) && value > 0)

    const durationHours =
      fromEntries[0] ?? readMetadataDuration(row.metadata) ?? null

    if (durationHours === null || durationHours <= 0) {
      continue
    }

    const confidenceValue = readMetadataString(row.metadata, 'confidence')
    const confidence =
      confidenceValue === SLEEP_CONFIDENCE_VALUES.ESTIMATED ||
      confidenceValue === SLEEP_CONFIDENCE_VALUES.USER_REPORTED
        ? confidenceValue
        : null

    entries.push({
      logId: row.id,
      date: performedDateKey,
      performedAt,
      loggedAt,
      durationHours,
      confidence,
      initializationSource: readMetadataString(row.metadata, 'initializationSource'),
    })
  }

  return entries.sort((left, right) => {
    const leftTime = left.loggedAt ?? left.performedAt
    const rightTime = right.loggedAt ?? right.performedAt
    return rightTime.localeCompare(leftTime)
  })
}

export function resolveSleepDurationMetricId(metrics: MetricNameRow[]): string | null {
  return metrics.find((metric) => metric.name === SLEEP_METRIC_NAMES.DURATION)?.id ?? null
}

const SLEEP_LOG_SELECT = `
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

export async function fetchSleepEntries(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<SleepEntry[]> {
  const { data, error } = await supabase
    .from('logs')
    .select(SLEEP_LOG_SELECT)
    .eq('habit_id', habitId)
    .eq('source', SLEEP_LOG_SOURCE)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to fetch sleep logs: ${error.message}`)
  }

  return parseSleepEntries((data as SleepLogRow[] | null) ?? [])
}

export async function writeSleepLog(
  supabase: SupabaseClient<Database>,
  input: WriteSleepLogInput
): Promise<string> {
  const {
    userId,
    habitId,
    durationHours,
    sleepDurationMetricId,
    performedDate,
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
    sessionContext,
    confidence = SLEEP_CONFIDENCE_VALUES.USER_REPORTED,
    initializationSource,
  } = input

  if (!Number.isFinite(durationHours) || durationHours <= 0 || durationHours > 24) {
    throw new Error('durationHours must be between 0 and 24')
  }

  const { performedDateKey, performedAt } = validateLoggingPerformedDate({
    performedDateKey: performedDate ?? calendarTodayDateKey ?? referenceDate ?? '',
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
  })

  const metadata = mergeLogMetadataWithSessionContext(
    buildSleepLogMetadata({
      durationHours,
      confidence,
      initializationSource,
    }),
    sessionContext
  )

  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .insert({
      user_id: userId,
      habit_id: habitId,
      date: performedDateKey,
      session_timestamp: performedAt,
      source: SLEEP_LOG_SOURCE,
      metadata: metadata as unknown as Json,
    })
    .select('id')
    .single()

  if (logError || !logRow) {
    throw new Error(`Failed to insert sleep log: ${logError?.message ?? 'no row returned'}`)
  }

  const { error: entryError } = await supabase.from('log_entries').insert({
    log_id: logRow.id,
    metric_id: sleepDurationMetricId,
    value: durationHours,
  })

  if (entryError) {
    await supabase.from('logs').delete().eq('id', logRow.id)
    throw new Error(`Failed to insert sleep log entry: ${entryError.message}`)
  }

  return logRow.id
}
