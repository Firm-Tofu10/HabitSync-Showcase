/**
 * Shared import contracts for all data sources (Kovaaks, Aim Lab, etc.).
 */

/** Supported import sources. Extend when adding new adapters. */
export type ImportSource = 'kovaaks' | 'aim_lab' | 'aim_beast' | 'manual' | 'developer'

/**
 * Normalized session produced by a source adapter after parsing.
 * Self-contained: includes `source` so downstream import steps do not
 * depend on adapter context. `sourceSessionKey` is adapter-defined and
 * fed into dedup (not the DB `external_id`).
 */
export type CanonicalSession = {
  /** Import source that produced this session. */
  source: ImportSource
  rawFileName: string
  /** Stable dedup key derived by the adapter (hashed into `logs.external_id`). */
  sourceSessionKey: string
  /** Session instant; semantics are adapter-defined (often local wall time). */
  sessionTimestamp: Date
  /** Calendar date for `logs.date` (`YYYY-MM-DD`), derived by the adapter. */
  sessionDate: string
  /** Human-readable scenario label for display and scenario resolution. */
  scenarioName: string
  /**
   * Stable scenario identifier from the source export, when available.
   * Kovaaks omits this (no separate ID beyond the scenario name).
   */
  scenarioSourceId?: string
  /** Mapped HabitSync metric values keyed by `metrics.name`. */
  metricValues: Record<string, number>
  /** Non-fatal parse quality signals (e.g. filename/body mismatch). */
  parseWarnings?: string[]
  /** Source-specific payload for debugging and future coaching. */
  rawMetadata?: Record<string, unknown>
}

export type ParseFileSuccess = {
  ok: true
  /** One entry for single-session files (Kovaaks); many for bulk exports (Aim Lab). */
  sessions: CanonicalSession[]
}

export type ParseFileFailure = {
  ok: false
  rawFileName: string
  errors: string[]
}

/** Result of parsing a single uploaded file. */
export type ParsedFileResult = ParseFileSuccess | ParseFileFailure

/** Contract implemented by each source-specific adapter (Kovaaks, Aim Lab, …). */
export type ImportAdapter = {
  source: ImportSource
  /** Metric names that must exist on the habit before import proceeds. */
  requiredMetricNames: readonly string[]
  parseFile: (fileName: string, fileContent: string) => ParsedFileResult
}

export type ImportFileInput = {
  fileName: string
  content: string
}

export type ImportFileError = {
  fileName: string
  reason: string
}

export type ImportFileWarning = {
  fileName: string
  reason: string
}

/** Aggregated result returned by import-service and the API route. */
export type ImportResult = {
  filesReceived: number
  imported: number
  skippedDuplicates: number
  failed: number
  newScenarios: string[]
  errors: ImportFileError[]
  warnings: ImportFileWarning[]
}
