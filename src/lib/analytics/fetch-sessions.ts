import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'
import {
  resolveLoggedAt,
  resolvePerformedAt,
  resolvePerformedDateKey,
} from '@/lib/logs'

import type {
  LogDisplayRecord,
  MetricDirection,
  SessionMetricValue,
  SessionRecord,
} from './types'

type LogEntryRow = {
  value: number
  metrics: {
    id: string
    name: string
    unit: string | null
    direction: string | null
  } | null
}

type LogRow = {
  id: string
  date: string | null
  session_timestamp: string | null
  created_at: string | null
  source: string
  accuracy: number | null
  score: number | null
  kills: number | null
  misses: number | null
  scenario_id: string | null
  scenarios: { name: string } | { name: string }[] | null
  log_entries: LogEntryRow[] | null
  metadata?: unknown
}

type LogDisplayRow = LogRow

function normalizeDirection(direction: string | null): MetricDirection {
  return direction === 'lower_better' ? 'lower_better' : 'higher_better'
}

function resolveScenarioName(
  scenarios: LogRow['scenarios']
): string | null {
  if (!scenarios) {
    return null
  }

  if (Array.isArray(scenarios)) {
    return scenarios[0]?.name ?? null
  }

  return scenarios.name
}

function mapLogEntry(entry: LogEntryRow): SessionMetricValue | null {
  if (!entry.metrics) {
    return null
  }

  return {
    metricId: entry.metrics.id,
    metricName: entry.metrics.name,
    unit: entry.metrics.unit,
    direction: normalizeDirection(entry.metrics.direction),
    value: entry.value,
  }
}

function metricValueByName(
  metrics: SessionMetricValue[],
  name: string
): number | null {
  const metric = metrics.find((entry) => entry.metricName === name)
  return metric?.value ?? null
}

function mapLogRow(row: LogRow): SessionRecord | null {
  const performedDateKey = resolvePerformedDateKey(row)
  const performedAt = resolvePerformedAt(row)
  if (!performedDateKey || !performedAt) {
    return null
  }

  const metrics = (row.log_entries ?? [])
    .map(mapLogEntry)
    .filter((entry): entry is SessionMetricValue => entry !== null)

  if (metrics.length === 0) {
    return null
  }

  return {
    logId: row.id,
    date: performedDateKey,
    performedAt,
    loggedAt: resolveLoggedAt(row),
    sessionTimestamp: row.session_timestamp,
    scenarioId: row.scenario_id,
    scenarioName: resolveScenarioName(row.scenarios),
    source: row.source,
    metrics,
  }
}

function resolveLogScenarioName(row: LogDisplayRow): string | null {
  return resolveScenarioName(row.scenarios)
}

function resolveLogMetadata(metadata: unknown): Record<string, unknown> | null {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return null
  }
  return metadata as Record<string, unknown>
}

function mapLogDisplayRow(row: LogDisplayRow): LogDisplayRecord | null {
  const performedDateKey = resolvePerformedDateKey(row)
  const performedAt = resolvePerformedAt(row)
  if (!performedDateKey || !performedAt) {
    return null
  }

  const metadata = resolveLogMetadata(row.metadata)
  const normalizedMetrics = (row.log_entries ?? [])
    .map(mapLogEntry)
    .filter((entry): entry is SessionMetricValue => entry !== null)

  if (normalizedMetrics.length > 0) {
    return {
      logId: row.id,
      date: performedDateKey,
      performedAt,
      loggedAt: resolveLoggedAt(row),
      sessionTimestamp: row.session_timestamp,
      scenarioId: row.scenario_id,
      scenarioName: resolveLogScenarioName(row),
      source: row.source,
      isImported: true,
      score: metricValueByName(normalizedMetrics, 'Score'),
      accuracy: metricValueByName(normalizedMetrics, 'Accuracy'),
      kills: metricValueByName(normalizedMetrics, 'Kills'),
      misses: metricValueByName(normalizedMetrics, 'Misses'),
      metadata,
    }
  }

  return {
    logId: row.id,
    date: performedDateKey,
    performedAt,
    loggedAt: resolveLoggedAt(row),
    sessionTimestamp: row.session_timestamp,
    scenarioId: row.scenario_id,
    scenarioName: resolveLogScenarioName(row),
    source: row.source,
    isImported: false,
    score: row.score,
    accuracy: row.accuracy,
    kills: row.kills,
    misses: row.misses,
    metadata,
  }
}

const LOG_SELECT = `
  id,
  date,
  session_timestamp,
  created_at,
  source,
  accuracy,
  score,
  kills,
  misses,
  scenario_id,
  metadata,
  scenarios ( name ),
  log_entries (
    value,
    metrics ( id, name, unit, direction )
  )
`

/** PostgREST default max rows per request — paginate rather than raising server limits. */
export const POSTGREST_PAGE_SIZE = 1000

type LogQueryPageResult = {
  data: LogRow[] | null
  error: { message: string } | null
}

async function fetchAllLogRows(
  fetchPage: (from: number, to: number) => Promise<LogQueryPageResult>
): Promise<LogRow[]> {
  const rows: LogRow[] = []
  let offset = 0

  while (true) {
    const to = offset + POSTGREST_PAGE_SIZE - 1
    const { data, error } = await fetchPage(offset, to)
    if (error) {
      throw new Error(`Failed to fetch logs: ${error.message}`)
    }

    const page = data ?? []
    rows.push(...page)
    if (page.length < POSTGREST_PAGE_SIZE) {
      break
    }
    offset += POSTGREST_PAGE_SIZE
  }

  return rows
}

/**
 * Load normalized session records for a habit from `logs` + `log_entries`.
 * Ordered by session timestamp when present, then date, then id.
 */
export async function fetchSessionsForHabit(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<SessionRecord[]> {
  const data = await fetchAllLogRows(async (from, to) => {
    const { data: page, error } = await supabase
      .from('logs')
      .select(LOG_SELECT)
      .eq('habit_id', habitId)
      .order('session_timestamp', { ascending: true, nullsFirst: true })
      .order('date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)

    return { data: page as LogRow[] | null, error }
  })

  return data
    .map(mapLogRow)
    .filter((session): session is SessionRecord => session !== null)
}

/**
 * Load all log rows for display (imported sessions via log_entries, manual via legacy columns).
 */
export async function fetchLogsForDisplay(
  supabase: SupabaseClient<Database>,
  habitId: string
): Promise<LogDisplayRecord[]> {
  const data = await fetchAllLogRows(async (from, to) => {
    const { data: page, error } = await supabase
      .from('logs')
      .select(LOG_SELECT)
      .eq('habit_id', habitId)
      .order('session_timestamp', { ascending: false, nullsFirst: false })
      .order('date', { ascending: false })
      .order('id', { ascending: false })
      .range(from, to)

    return { data: page as LogRow[] | null, error }
  })

  return data
    .map(mapLogDisplayRow)
    .filter((log): log is LogDisplayRecord => log !== null)
}
