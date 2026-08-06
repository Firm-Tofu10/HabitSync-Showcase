import type { LogDisplayRecord } from './types'

/** Logs that count toward streaks/calendars but must not affect performance analytics. */
export const CONSISTENCY_ONLY_LOG_SOURCES = ['developer'] as const

export type ConsistencyOnlyLogSource = (typeof CONSISTENCY_ONLY_LOG_SOURCES)[number]

export function isConsistencyOnlyLog(log: LogDisplayRecord): boolean {
  return CONSISTENCY_ONLY_LOG_SOURCES.includes(
    log.source as ConsistencyOnlyLogSource
  )
}

/** Logs that drive trends, coaching, recommendations, and performance form. */
export function filterPerformanceLogs(logs: LogDisplayRecord[]): LogDisplayRecord[] {
  return logs.filter((log) => !isConsistencyOnlyLog(log))
}
