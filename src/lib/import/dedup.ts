import { createHash } from 'node:crypto'

import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

import type { ImportSource } from './adapters/types'

export type DedupCheckResult = {
  externalId: string
  isDuplicate: boolean
  existingLogId?: string
}

/**
 * Deterministic import identity stored on `logs.external_id`.
 * Preimage: `{habit_id}|{source}|{sourceSessionKey}` → SHA-256 hex.
 */
export function buildImportExternalId(
  habitId: string,
  source: ImportSource,
  sourceSessionKey: string
): string {
  const trimmedKey = sourceSessionKey.trim()
  if (!trimmedKey) {
    throw new Error('sourceSessionKey must not be empty')
  }

  const preimage = `${habitId}|${source}|${trimmedKey}`
  return createHash('sha256').update(preimage, 'utf8').digest('hex')
}

/**
 * Compute `external_id` and check whether this session was already imported.
 */
export async function checkImportDuplicate(
  supabase: SupabaseClient<Database>,
  habitId: string,
  source: ImportSource,
  sourceSessionKey: string
): Promise<DedupCheckResult> {
  const externalId = buildImportExternalId(habitId, source, sourceSessionKey)

  const { data, error } = await supabase
    .from('logs')
    .select('id')
    .eq('habit_id', habitId)
    .eq('source', source)
    .eq('external_id', externalId)
    .maybeSingle()

  if (error) {
    throw new Error(`Failed to check import duplicate: ${error.message}`)
  }

  return {
    externalId,
    isDuplicate: data !== null,
    ...(data ? { existingLogId: data.id } : {}),
  }
}
