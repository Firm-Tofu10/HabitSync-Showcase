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
  mergeLogMetadataWithSessionContext,
  type SessionContext,
} from '@/lib/capacity/session-context'

type MetricNameRow = { id: string; name: string }
type MetricGoalRow = { name: string; target: number | null }

import { WATER_LOG_SOURCE, WATER_METRIC_NAMES } from './constants'
import type { WaterIntakeEntry } from './types'

export type WaterLogRow = {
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

export type WriteWaterIntakeLogInput = {
  userId: string
  habitId: string
  amountOz: number
  waterIntakeMetricId: string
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

function readMetadataAmount(metadata: Json | null): number | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }

  const value = (metadata as Record<string, unknown>).waterIntakeOz
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Parse water intake entries from log rows (log_entries or metadata fallback).
 */
export function parseWaterIntakeEntries(rows: WaterLogRow[]): WaterIntakeEntry[] {
  const entries: WaterIntakeEntry[] = []

  for (const row of rows) {
    const performedDateKey = resolvePerformedDateKey(row)
    const performedAt = resolvePerformedAt(row)
    if (!performedDateKey || !performedAt) {
      continue
    }

    const loggedAt = resolveLoggedAt(row)

    const fromEntries = (row.log_entries ?? [])
      .filter((entry) => entry.metrics?.name === WATER_METRIC_NAMES.INTAKE)
      .map((entry) => entry.value)
      .filter((value) => Number.isFinite(value) && value > 0)

    if (fromEntries.length > 0) {
      for (const amountOz of fromEntries) {
        entries.push({
          logId: row.id,
          date: performedDateKey,
          performedAt,
          loggedAt,
          amountOz,
        })
      }
      continue
    }

    const metadataAmount = readMetadataAmount(row.metadata)
    if (metadataAmount !== null && metadataAmount > 0) {
      entries.push({
        logId: row.id,
        date: performedDateKey,
        performedAt,
        loggedAt,
        amountOz: metadataAmount,
      })
    }
  }

  return entries.sort((left, right) => {
    const leftTime = left.loggedAt ?? left.performedAt
    const rightTime = right.loggedAt ?? right.performedAt
    return rightTime.localeCompare(leftTime)
  })
}

export function resolveWaterIntakeMetricId(metrics: MetricNameRow[]): string | null {
  return metrics.find((metric) => metric.name === WATER_METRIC_NAMES.INTAKE)?.id ?? null
}

export function resolveDailyGoalOz(
  metrics: MetricGoalRow[],
  fallbackGoalOz: number
): number {
  const goalMetric = metrics.find((metric) => metric.name === WATER_METRIC_NAMES.GOAL)
  if (goalMetric?.target !== null && goalMetric?.target !== undefined && goalMetric.target > 0) {
    return goalMetric.target
  }

  return fallbackGoalOz
}

const WATER_LOG_SELECT = `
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

/**
 * Load water intake log entries for a habit.
 */
export async function fetchWaterIntakeEntries(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<WaterIntakeEntry[]> {
  const { data, error } = await supabase
    .from('logs')
    .select(WATER_LOG_SELECT)
    .eq('habit_id', habitId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    throw new Error(`Failed to fetch water intake logs: ${error.message}`)
  }

  return parseWaterIntakeEntries((data as WaterLogRow[] | null) ?? [])
}

/**
 * Record a single water intake entry (one log row per drink event).
 */
export async function writeWaterIntakeLog(
  supabase: SupabaseClient<Database>,
  input: WriteWaterIntakeLogInput
): Promise<string> {
  const {
    userId,
    habitId,
    amountOz,
    waterIntakeMetricId,
    date,
    performedDate,
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
    sessionContext,
  } = input

  if (!Number.isFinite(amountOz) || amountOz <= 0) {
    throw new Error('amountOz must be a positive number')
  }

  const { performedDateKey, performedAt } = validateLoggingPerformedDate({
    performedDateKey: performedDate ?? date ?? calendarTodayDateKey ?? referenceDate ?? '',
    calendarTodayDateKey,
    referenceDate,
    timeSettings,
  })

  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .insert({
      user_id: userId,
      habit_id: habitId,
      date: performedDateKey,
      session_timestamp: performedAt,
      source: WATER_LOG_SOURCE,
      metadata: mergeLogMetadataWithSessionContext(
        { waterIntakeOz: amountOz, entryType: 'water_intake' },
        sessionContext
      ),
    })
    .select('id')
    .single()

  if (logError || !logRow) {
    throw new Error(`Failed to insert water log: ${logError?.message ?? 'no row returned'}`)
  }

  const { error: entryError } = await supabase.from('log_entries').insert({
    log_id: logRow.id,
    metric_id: waterIntakeMetricId,
    value: amountOz,
  })

  if (entryError) {
    await supabase.from('logs').delete().eq('id', logRow.id)
    throw new Error(`Failed to insert water log entry: ${entryError.message}`)
  }

  return logRow.id
}
