import type { LogDisplayRecord } from '@/lib/analytics/types'
import type { HabitPlatformSummary } from '@/lib/archetypes/platform-analytics'
import {
  CHECKOFF_COMPLETION_OUTCOME_KEY,
  resolveCheckoffCompletionOutcome,
  type CheckoffCompletionOutcome,
} from '@/lib/habits/checkoff-completion-outcome'

/**
 * Platform consistency — Habit Day "Not Today" (Outcome Logging No).
 *
 * Reuses the Checkoff evidence model (`completionOutcome: 'no'`) for any archetype.
 * Does not create activity evidence when writers use developer_activity + no.
 */

/** Explicit Not Today / Outcome Logging No for the reference Habit Day. */
export function hasHabitDayNotTodayAnswer(
  summary: Pick<HabitPlatformSummary, 'checkoffDayOutcome'>
): boolean {
  return summary.checkoffDayOutcome === 'no'
}

function logRecencyKey(log: LogDisplayRecord): string {
  return log.performedAt || log.loggedAt || log.sessionTimestamp || ''
}

function hasExplicitCompletionOutcomeMetadata(metadata: LogDisplayRecord['metadata']): boolean {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return false
  }
  return CHECKOFF_COMPLETION_OUTCOME_KEY in (metadata as Record<string, unknown>)
}

/**
 * Latest explicit Outcome Logging answer for the Habit Day.
 * Ignores quantitative / study logs that never set `completionOutcome`, so a water
 * or study log cannot accidentally clear Not Today.
 */
export function resolveExplicitHabitDayOutcome(
  logs: readonly LogDisplayRecord[],
  referenceDate: string
): CheckoffCompletionOutcome | null {
  const explicit = logs
    .filter(
      (log) => log.date === referenceDate && hasExplicitCompletionOutcomeMetadata(log.metadata)
    )
    .sort((left, right) => logRecencyKey(right).localeCompare(logRecencyKey(left)))

  if (explicit.length === 0) {
    return null
  }

  return resolveCheckoffCompletionOutcome(explicit[0]!.metadata)
}

/**
 * Patch summaries so non-checkoff habits can surface an explicit Not Today answer
 * resolved from Outcome Logging metadata (same model as Checkoff).
 *
 * Only writes `checkoffDayOutcome: 'no'` when an explicit No is the latest outcome answer.
 */
export function enrichPlatformSummariesWithHabitDayOutcomes(input: {
  summaries: readonly HabitPlatformSummary[]
  logsByHabitId: ReadonlyMap<string, readonly LogDisplayRecord[]>
  referenceDate: string
}): HabitPlatformSummary[] {
  return input.summaries.map((summary) => {
    const logs = input.logsByHabitId.get(summary.habitId) ?? []
    const explicitOutcome = resolveExplicitHabitDayOutcome(logs, input.referenceDate)

    if (explicitOutcome === 'no') {
      return {
        ...summary,
        checkoffDayOutcome: 'no',
      }
    }

    return summary
  })
}
