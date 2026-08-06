import type { LogDisplayRecord } from '@/lib/analytics/types'

/**
 * Binary Habit Day answer for Checkoff habits.
 * Extensible later (skipped / excused / n/a) without changing the “log = answered” model.
 */
export type CheckoffCompletionOutcome = 'yes' | 'no'

export const CHECKOFF_COMPLETION_OUTCOME_KEY = 'completionOutcome' as const

/**
 * Resolve outcome from log metadata.
 * Missing / unknown → `yes` so historical "Mark done" rows remain successful completions.
 */
export function resolveCheckoffCompletionOutcome(
  metadata: LogDisplayRecord['metadata'] | unknown
): CheckoffCompletionOutcome {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) {
    return 'yes'
  }

  const raw = (metadata as Record<string, unknown>)[CHECKOFF_COMPLETION_OUTCOME_KEY]
  if (raw === 'no') {
    return 'no'
  }

  return 'yes'
}

export function isCheckoffSuccessfulCompletion(log: LogDisplayRecord): boolean {
  return resolveCheckoffCompletionOutcome(log.metadata) === 'yes'
}

/** Logs that count toward completion, streaks, and expectation progress. */
export function filterCheckoffSuccessfulLogs(logs: readonly LogDisplayRecord[]): LogDisplayRecord[] {
  return logs.filter(isCheckoffSuccessfulCompletion)
}

function logRecencyKey(log: LogDisplayRecord): string {
  return log.performedAt || log.loggedAt || log.sessionTimestamp || ''
}

/**
 * Latest answer per performed day (multiple logs on one day → most recent wins).
 */
export function resolveLatestCheckoffOutcomeByDate(
  logs: readonly LogDisplayRecord[]
): Map<string, CheckoffCompletionOutcome> {
  const sorted = [...logs].sort((left, right) => {
    const byDate = right.date.localeCompare(left.date)
    if (byDate !== 0) {
      return byDate
    }
    return logRecencyKey(right).localeCompare(logRecencyKey(left))
  })

  const outcomes = new Map<string, CheckoffCompletionOutcome>()
  for (const log of sorted) {
    if (!outcomes.has(log.date)) {
      outcomes.set(log.date, resolveCheckoffCompletionOutcome(log.metadata))
    }
  }

  return outcomes
}

/** Habit Day answer for the reference date, or null when unanswered. */
export function resolveCheckoffDayOutcome(
  logs: readonly LogDisplayRecord[],
  referenceDate: string
): CheckoffCompletionOutcome | null {
  return resolveLatestCheckoffOutcomeByDate(logs).get(referenceDate) ?? null
}
