import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import type { CanonicalSession } from './adapters/types'
import { buildImportLogMetadata } from './log-metadata'
import type { ResolvedMetricEntry } from './metric-resolver'

export type WriteImportLogInput = {
  userId: string
  habitId: string
  scenarioId: string
  externalId: string
  session: CanonicalSession
  metricEntries: ResolvedMetricEntry[]
}

export type WriteImportLogResult = {
  logId: string
  entryCount: number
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

/**
 * Insert one imported session as a `logs` header plus `log_entries` rows.
 * Legacy denormalized metric columns on `logs` are left null.
 */
export async function writeImportLog(
  supabase: SupabaseClient<Database>,
  input: WriteImportLogInput
): Promise<WriteImportLogResult> {
  const { userId, habitId, scenarioId, externalId, session, metricEntries } =
    input

  if (metricEntries.length === 0) {
    throw new Error('metricEntries must not be empty')
  }

  const metadata = buildImportLogMetadata(session)

  const { data: logRow, error: logError } = await supabase
    .from('logs')
    .insert({
      user_id: userId,
      habit_id: habitId,
      scenario_id: scenarioId,
      date: session.sessionDate,
      session_timestamp: session.sessionTimestamp.toISOString(),
      source: session.source,
      external_id: externalId,
      metadata,
    })
    .select('id')
    .single()

  if (logError || !logRow) {
    throw new Error(
      `Failed to insert log: ${logError?.message ?? 'no row returned'}`
    )
  }

  const entryRows = metricEntries.map((entry) => ({
    log_id: logRow.id,
    metric_id: entry.metricId,
    value: entry.value,
  }))

  const { error: entriesError } = await supabase
    .from('log_entries')
    .insert(entryRows)

  if (entriesError) {
    try {
      await deleteLogById(supabase, logRow.id)
    } catch (compensateError) {
      const compensateMessage =
        compensateError instanceof Error
          ? compensateError.message
          : 'unknown compensation error'

      throw new Error(
        `Failed to insert log entries: ${entriesError.message}. ${compensateMessage}`
      )
    }

    throw new Error(`Failed to insert log entries: ${entriesError.message}`)
  }

  return {
    logId: logRow.id,
    entryCount: entryRows.length,
  }
}
