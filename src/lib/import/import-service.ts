import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import type {
  ImportAdapter,
  ImportFileInput,
  ImportFileWarning,
  ImportResult,
} from './adapters/types'
import {
  buildImportExternalId,
  checkImportDuplicate,
} from './dedup'
import { applyPerformedDateToSession } from './performed-date'
import { writeImportLog } from './log-writer'
import {
  preflightHabitMetrics,
  resolveMetricValues,
} from './metric-resolver'
import { createScenarioCache, resolveScenario } from './scenario-resolver'

export type ImportBatchInput = {
  supabase: SupabaseClient<Database>
  userId: string
  habitId: string
  adapter: ImportAdapter
  files: ImportFileInput[]
  /** Performed calendar day (YYYY-MM-DD) applied to every imported session in the batch. */
  performedDate?: string
  /** Calendar today in the user's home timezone — validation max anchor. */
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
}

const UNIQUE_VIOLATION_CODE = '23505'

function createEmptyResult(filesReceived: number): ImportResult {
  return {
    filesReceived,
    imported: 0,
    skippedDuplicates: 0,
    failed: 0,
    newScenarios: [],
    errors: [],
    warnings: [],
  }
}

function isDuplicateLogWriteError(error: unknown): boolean {
  if (!(error instanceof Error)) return false

  return (
    error.message.includes(UNIQUE_VIOLATION_CODE) ||
    error.message.toLowerCase().includes('duplicate key')
  )
}

async function verifyHabitOwnership(
  supabase: SupabaseClient<Database>,
  habitId: string,
  userId: string
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const { data, error } = await supabase
    .from('habits')
    .select('id')
    .eq('id', habitId)
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    return { ok: false, reason: `Failed to verify habit ownership: ${error.message}` }
  }

  if (!data) {
    return { ok: false, reason: 'Habit not found or access denied' }
  }

  return { ok: true }
}

function appendParseWarnings(
  warnings: ImportFileWarning[],
  fileName: string,
  parseWarnings: string[] | undefined
): void {
  for (const reason of parseWarnings ?? []) {
    warnings.push({ fileName, reason })
  }
}

/**
 * Source-agnostic import orchestrator: parse files, dedup sessions, resolve
 * scenarios/metrics, and write logs + log_entries.
 */
export async function importFiles(input: ImportBatchInput): Promise<ImportResult> {
  const { supabase, userId, habitId, adapter, files } = input
  const result = createEmptyResult(files.length)

  const ownership = await verifyHabitOwnership(supabase, habitId, userId)
  if (!ownership.ok) {
    result.errors.push({ fileName: '(batch)', reason: ownership.reason })
    return result
  }

  const preflight = await preflightHabitMetrics(
    supabase,
    habitId,
    adapter.requiredMetricNames
  )
  if (!preflight.ok) {
    result.errors.push({
      fileName: '(batch)',
      reason: `Missing required metrics: ${preflight.missingRequired.join(', ')}`,
    })
    return result
  }

  const metricsCache = preflight.metricsCache
  const scenarioCache = createScenarioCache()
  const batchDedup = new Set<string>()
  const newScenarioNames = new Set<string>()

  for (const file of files) {
    const parsed = adapter.parseFile(file.fileName, file.content)

    if (!parsed.ok) {
      result.failed += 1
      for (const reason of parsed.errors) {
        result.errors.push({ fileName: parsed.rawFileName, reason })
      }
      continue
    }

    for (const session of parsed.sessions) {
      appendParseWarnings(result.warnings, file.fileName, session.parseWarnings)

      let externalId: string
      try {
        externalId = buildImportExternalId(
          habitId,
          session.source,
          session.sourceSessionKey
        )
      } catch (error) {
        result.failed += 1
        result.errors.push({
          fileName: file.fileName,
          reason:
            error instanceof Error ? error.message : 'Invalid sourceSessionKey',
        })
        continue
      }

      if (batchDedup.has(externalId)) {
        result.skippedDuplicates += 1
        continue
      }

      try {
        const dedup = await checkImportDuplicate(
          supabase,
          habitId,
          session.source,
          session.sourceSessionKey
        )

        if (dedup.isDuplicate) {
          batchDedup.add(externalId)
          result.skippedDuplicates += 1
          continue
        }

        const scenario = await resolveScenario(
          supabase,
          habitId,
          session.scenarioName,
          scenarioCache
        )

        if (scenario.created) {
          newScenarioNames.add(scenario.resolvedName)
        }

        const metrics = resolveMetricValues(
          metricsCache,
          session.metricValues,
          adapter.requiredMetricNames
        )

        if (!metrics.ok) {
          result.failed += 1
          result.errors.push({
            fileName: file.fileName,
            reason: `Missing required metrics: ${metrics.missingRequired.join(', ')}`,
          })
          continue
        }

        for (const key of metrics.unmappedKeys) {
          result.warnings.push({
            fileName: file.fileName,
            reason: `Unmapped metric key skipped: ${key}`,
          })
        }

        const sessionToWrite = input.performedDate
          ? applyPerformedDateToSession(session, input.performedDate, {
              calendarTodayDateKey: input.calendarTodayDateKey ?? input.referenceDate,
              referenceDate: input.referenceDate,
            })
          : session

        await writeImportLog(supabase, {
          userId,
          habitId,
          scenarioId: scenario.scenarioId,
          externalId: dedup.externalId,
          session: sessionToWrite,
          metricEntries: metrics.entries,
        })

        batchDedup.add(externalId)
        result.imported += 1
      } catch (error) {
        if (isDuplicateLogWriteError(error)) {
          batchDedup.add(externalId)
          result.skippedDuplicates += 1
          continue
        }

        result.failed += 1
        result.errors.push({
          fileName: file.fileName,
          reason: error instanceof Error ? error.message : 'Import failed',
        })
      }
    }
  }

  result.newScenarios = [...newScenarioNames].sort()
  return result
}
