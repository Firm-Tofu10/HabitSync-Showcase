import { performedAtFromDateKey } from '@/lib/logs'

import type { LogDisplayRecord, SessionRecord } from './types'

/** Build a SessionRecord for unit tests with performed/logged timestamps filled in. */
export function buildSessionRecord(
  overrides: Partial<SessionRecord> & Pick<SessionRecord, 'logId' | 'date'>
): SessionRecord {
  const performedAt =
    overrides.performedAt ??
    overrides.sessionTimestamp ??
    performedAtFromDateKey(overrides.date)

  return {
    scenarioId: 'scenario-a',
    scenarioName: 'Scenario A',
    source: 'kovaaks',
    metrics: [],
    loggedAt: overrides.loggedAt ?? null,
    sessionTimestamp: overrides.sessionTimestamp ?? performedAt,
    ...overrides,
    performedAt,
  }
}

/** Build a LogDisplayRecord for unit tests with performed/logged timestamps filled in. */
export function buildLogDisplayRecord(
  overrides: Partial<LogDisplayRecord> & Pick<LogDisplayRecord, 'logId' | 'date'>
): LogDisplayRecord {
  const performedAt =
    overrides.performedAt ??
    overrides.sessionTimestamp ??
    performedAtFromDateKey(overrides.date)

  return {
    scenarioId: null,
    scenarioName: null,
    source: 'kovaaks',
    isImported: true,
    score: null,
    accuracy: null,
    kills: null,
    misses: null,
    loggedAt: overrides.loggedAt ?? null,
    sessionTimestamp: overrides.sessionTimestamp ?? performedAt,
    ...overrides,
    performedAt,
  }
}
