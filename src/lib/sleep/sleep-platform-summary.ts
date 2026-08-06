import type { LogDisplayRecord } from '@/lib/analytics/types'
import { buildCustomCheckoffPlatformSummary } from '@/lib/archetypes/custom-platform-summary'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import { getActivityArchetypeOrDefault } from '@/lib/archetypes/registry'
import { withSharedHabitPresentation } from '@/lib/archetypes/shared-habit-presentation'
import type { CapacityContext } from '@/lib/capacity/resolve-capacity-context'
import type { Database } from '@/lib/database.types'

type HabitRow = Database['public']['Tables']['habits']['Row']

export type SleepPlatformSummaryFromDataInput = {
  habit: HabitRow
  logs: LogDisplayRecord[]
  referenceDate: string
  /** Optional — when supplied, wires real vacation pauses into the canonical Streak (Contract C9). */
  capacity?: CapacityContext
}

/**
 * Sleep uses the existing lifestyle consistency pipeline today.
 * Duration metadata is stored for future analytics without changing engines.
 *
 * Canonical Platform Summary composition for Sleep — same path Dashboard uses
 * via `buildHabitPlatformSummary` → `buildSleepPlatformSummaryAsync`.
 */
export function buildSleepHabitPlatformSummaryFromData(
  input: SleepPlatformSummaryFromDataInput
): HabitPlatformSummary {
  const summary = buildCustomCheckoffPlatformSummary(input)
  const archetype = getActivityArchetypeOrDefault('sleep')

  return withSharedHabitPresentation({
    ...summary,
    archetypeId: 'sleep',
    archetypeName: archetype.name,
    coaching: {
      ...summary.coaching,
      archetypeId: 'sleep',
    },
  })
}

/** Alias — same canonical composition used by Dashboard async entry. */
export const buildSleepPlatformSummary = buildSleepHabitPlatformSummaryFromData
