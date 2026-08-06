import type { Json } from '@/lib/database.types'

import type { CanonicalSession } from './adapters/types'

const METRIC_SUMMARY_KEYS = new Set([
  'score',
  'kills',
  'missCount',
  'hitCount',
])

/**
 * Build optional `logs.metadata` for an imported session.
 * Excludes normalized metric values already stored in `log_entries`.
 */
export function buildImportLogMetadata(session: CanonicalSession): Json {
  const metadata: Record<string, Json> = {
    sourceSessionKey: session.sourceSessionKey,
    originalFilename: session.rawFileName,
  }

  const raw = session.rawMetadata ?? {}

  if (typeof raw.nativeSessionId === 'string' && raw.nativeSessionId.trim()) {
    metadata.nativeSessionId = raw.nativeSessionId
  }

  if (session.parseWarnings && session.parseWarnings.length > 0) {
    metadata.parseWarnings = session.parseWarnings
  }

  const summary: Record<string, Json> = {}

  if (typeof raw.sourceVersion === 'string' && raw.sourceVersion.trim()) {
    summary.sourceVersion = raw.sourceVersion
  }
  if (typeof raw.challengeStart === 'string' && raw.challengeStart.trim()) {
    summary.challengeStart = raw.challengeStart
  }
  if (typeof raw.hitCount === 'number' && Number.isFinite(raw.hitCount)) {
    summary.hitCount = raw.hitCount
  }
  if (typeof raw.fightTime === 'number' && Number.isFinite(raw.fightTime)) {
    summary.fightTime = raw.fightTime
  }
  if (typeof raw.damageDone === 'number' && Number.isFinite(raw.damageDone)) {
    summary.damageDone = raw.damageDone
  }
  if (typeof raw.pauseCount === 'number' && Number.isFinite(raw.pauseCount)) {
    summary.pauseCount = raw.pauseCount
  }
  if (typeof raw.pauseDuration === 'number' && Number.isFinite(raw.pauseDuration)) {
    summary.pauseDuration = raw.pauseDuration
  }

  if (Object.keys(summary).length > 0) {
    metadata.summary = summary
  }

  // Guard against accidentally storing metric duplicates in future rawMetadata keys.
  for (const key of Object.keys(metadata)) {
    if (METRIC_SUMMARY_KEYS.has(key)) {
      delete metadata[key]
    }
  }

  return metadata
}
