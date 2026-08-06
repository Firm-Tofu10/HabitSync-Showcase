import type { SupabaseClient } from '@supabase/supabase-js'

import type { Database, Json } from '@/lib/database.types'
import type { CheckoffCompletionOutcome } from '@/lib/habits/checkoff-completion-outcome'
import type { UserTimeSettings } from '@/lib/logs'
import { validateLoggingPerformedDate } from '@/lib/logs'
import {
  mergeLogMetadataWithSessionContext,
  type SessionContext,
} from '@/lib/capacity/session-context'

export const DEVELOPER_ACTIVITY_SOURCE = 'developer' as const

export type DeveloperActivityMetadata = {
  entryType: 'developer_activity'
  note?: string
  /**
   * Explicit Habit Day outcome for Checkoff habits.
   * Presence of a log = answered; this field is the binary result.
   * Omitted / historical rows are treated as successful completion (`yes`).
   */
  completionOutcome?: CheckoffCompletionOutcome
}

export type WriteDeveloperActivityDayInput = {
  userId: string
  habitId: string
  performedDate?: string
  calendarTodayDateKey?: string
  /** @deprecated Use {@link calendarTodayDateKey}. */
  referenceDate?: string
  timeSettings?: UserTimeSettings
  note?: string
  sessionContext?: SessionContext
  /** Defaults to `yes` (successful completion). */
  completionOutcome?: CheckoffCompletionOutcome
}

/**
 * Insert a minimal log row that counts toward training-day streaks only.
 * No log_entries — performance pipelines ignore rows without metrics.
 */
export async function writeDeveloperActivityDay(
  supabase: SupabaseClient<Database>,
  input: WriteDeveloperActivityDayInput
): Promise<string> {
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

  const completionOutcome = input.completionOutcome ?? 'yes'

  const metadata = mergeLogMetadataWithSessionContext(
    {
      entryType: 'developer_activity',
      completionOutcome,
      ...(input.note?.trim() ? { note: input.note.trim() } : {}),
    } satisfies DeveloperActivityMetadata,
    input.sessionContext
  )

  const { data: logRow, error } = await supabase
    .from('logs')
    .insert({
      user_id: input.userId,
      habit_id: input.habitId,
      date: performedDateKey,
      session_timestamp: performedAt,
      source: DEVELOPER_ACTIVITY_SOURCE,
      metadata: metadata as unknown as Json,
    })
    .select('id')
    .single()

  if (error || !logRow) {
    throw new Error(`Failed to insert developer activity: ${error?.message ?? 'no row'}`)
  }

  return logRow.id
}
