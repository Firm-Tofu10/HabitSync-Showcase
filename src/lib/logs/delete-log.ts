import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database } from '@/lib/database.types'

/**
 * Deletes a habit log by id. Related `log_entries` cascade at the database.
 * Authoritative logging-layer delete — presentation must call this rather than
 * issuing Supabase deletes from UI components.
 */
export async function deleteLogById(
  supabase: SupabaseClient<Database>,
  logId: string
): Promise<void> {
  const { error } = await supabase.from('logs').delete().eq('id', logId)

  if (error) {
    throw new Error(`Failed to delete log ${logId}: ${error.message}`)
  }
}
