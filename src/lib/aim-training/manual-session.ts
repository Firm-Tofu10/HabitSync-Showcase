import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database, Json } from '@/lib/database.types'
import { KOVAAKS_REQUIRED_METRICS } from '@/lib/import/adapters/kovaaks/metric-map.config'
import {
  loadHabitMetrics,
  resolveMetricValues,
  type ResolvedMetricEntry,
} from '@/lib/import/metric-resolver'
import {
  createScenarioCache,
  resolveScenario,
} from '@/lib/import/scenario-resolver'
import type { UserTimeSettings } from '@/lib/logs'
import { validateLoggingPerformedDate } from '@/lib/logs'
import {
  mergeLogMetadataWithSessionContext,
  type SessionContext,
} from '@/lib/capacity/session-context'

export const MANUAL_AIM_SESSION_SOURCE = 'manual' as const

export type ManualAimSessionMetadata = {
  entryType: 'manual_aim_session'
}

export type WriteManualAimSessionInput = {
  userId: string
  habitId: string
  scenarioName: string
  accuracy: number
  score: number
  kills: number
  misses?: number
  performedDate?: string
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
  timeSettings?: UserTimeSettings
  sessionContext?: SessionContext
}

async function deleteLogById(
  supabase: SupabaseClient<Database>,
  logId: string
): Promise<void> {
  const { error } = await supabase.from('logs').delete().eq('id', logId)

  if (error) {
    throw new Error(`Failed to compensate orphaned log ${logId}: ${error.message}`)
  }
}

function assertFiniteMetric(label: string, value: number): void {
  if (!Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`)
  }
}

/**
 * Insert a manual aim-training session using the canonical write path:
 * `logs` header + `log_entries` metric rows (no legacy denormalized columns).
 */
export async function writeManualAimSession(
  supabase: SupabaseClient<Database>,
  input: WriteManualAimSessionInput
): Promise<string> {
  const scenarioName = input.scenarioName.trim()
  if (!scenarioName) {
    throw new Error('Scenario name is required')
  }

  assertFiniteMetric('Accuracy', input.accuracy)
  assertFiniteMetric('Score', input.score)
  assertFiniteMetric('Kills', input.kills)

  const misses = input.misses ?? 0
  assertFiniteMetric('Misses', misses)

  const { performedDateKey, performedAt } = validateLoggingPerformedDate({
    performedDateKey:
      input.performedDate ??
      input.calendarTodayDateKey ??
      input.referenceDate ??
      '',
    calendarTodayDateKey: input.calendarTodayDateKey,
    referenceDate: input.referenceDate,
    timeSettings: input.timeSettings,
  })

  const metricsCache = await loadHabitMetrics(supabase, input.habitId)
  const resolved = resolveMetricValues(
    metricsCache,
    {
      Accuracy: input.accuracy,
      Score: input.score,
      Kills: input.kills,
      Misses: misses,
    },
    KOVAAKS_REQUIRED_METRICS
  )

  if (!resolved.ok) {
    throw new Error(
      `Missing required metrics: ${resolved.missingRequired.join(', ')}`
    )
  }

  const metricEntries = resolved.entries.filter(
    (entry): entry is ResolvedMetricEntry => Number.isFinite(entry.value)
  )

  if (metricEntries.length === 0) {
    throw new Error('At least one metric value is required')
  }

  const scenarioCache = createScenarioCache()
  const scenario = await resolveScenario(
    supabase,
    input.habitId,
    scenarioName,
    scenarioCache
  )

  const metadata = mergeLogMetadataWithSessionContext(
    {
      entryType: 'manual_aim_session',
    } satisfies ManualAimSessionMetadata,
    input.sessionContext
  )

  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .insert({
      user_id: input.userId,
      habit_id: input.habitId,
      scenario_id: scenario.scenarioId,
      date: performedDateKey,
      session_timestamp: performedAt,
      source: MANUAL_AIM_SESSION_SOURCE,
      metadata: metadata as unknown as Json,
    })
    .select('id')
    .single()

  if (logError || !logRow) {
    throw new Error(
      `Failed to insert manual session log: ${logError?.message ?? 'no row returned'}`
    )
  }

  const entryRows = metricEntries.map((entry) => ({
    log_id: logRow.id,
    metric_id: entry.metricId,
    value: entry.value,
  }))

  const { error: entriesError } = await supabase.from('log_entries').insert(entryRows)

  if (entriesError) {
    await deleteLogById(supabase, logRow.id)
    throw new Error(`Failed to insert manual session log entries: ${entriesError.message}`)
  }

  return logRow.id
}
