import type { CanonicalSession, ParsedFileResult } from '../types'
import {
  buildKovaaksSourceSessionKey,
  formatKovaaksSessionDate,
  normalizeScenarioKey,
  normalizeScenarioName,
  parseKovaaksFilename,
} from './filename'
import {
  computeKovaaksAccuracy,
  KOVAAKS_REQUIRED_SUMMARY_FIELDS,
  mapKovaaksSummaryField,
} from './metric-map.config'

const KOVAAKS_SOURCE = 'kovaaks' as const

const STRING_SUMMARY_FIELDS = new Set([
  'Scenario',
  'Hash',
  'Game Version',
  'Challenge Start',
])

type ParsedSummary = Record<string, number | string>

function splitFileSections(fileContent: string): string[] {
  return fileContent
    .split(/\r?\n\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean)
}

function parseKeyValueSection(content: string): Record<string, string> {
  const result: Record<string, string> = {}

  for (const line of content.split(/\r?\n/)) {
    const separatorIndex = line.indexOf(':,')
    if (separatorIndex === -1) continue

    const label = line.slice(0, separatorIndex)
    const value = line.slice(separatorIndex + 2)
    result[label] = value
  }

  return result
}

function parseNumericSummaryValue(field: string, rawValue: string): number | null {
  const value = Number(rawValue)
  if (!Number.isFinite(value)) return null
  return value
}

function parseSummarySection(content: string): ParsedSummary | string[] {
  const raw = parseKeyValueSection(content)
  const errors: string[] = []

  for (const field of KOVAAKS_REQUIRED_SUMMARY_FIELDS) {
    if (!(field in raw)) {
      errors.push(`Missing summary field: ${field}`)
      continue
    }

    if (field !== 'Hash' && raw[field].trim() === '') {
      errors.push(`Missing summary field: ${field}`)
    }
  }

  if (errors.length > 0) return errors

  const hitCount = parseNumericSummaryValue('Hit Count', raw['Hit Count'])
  const missCount = parseNumericSummaryValue('Miss Count', raw['Miss Count'])

  if (hitCount === null) {
    errors.push('Invalid numeric summary field: Hit Count')
  }
  if (missCount === null) {
    errors.push('Invalid numeric summary field: Miss Count')
  }

  if (errors.length > 0) return errors

  if (hitCount! + missCount! === 0) {
    errors.push('Cannot compute Accuracy: Hit Count + Miss Count is 0')
    return errors
  }

  const summary: ParsedSummary = {}

  for (const [field, rawValue] of Object.entries(raw)) {
    if (STRING_SUMMARY_FIELDS.has(field)) {
      summary[field] = rawValue
      continue
    }

    const numericValue = parseNumericSummaryValue(field, rawValue)
    if (numericValue === null) {
      errors.push(`Invalid numeric summary field: ${field}`)
      continue
    }

    summary[field] = numericValue
  }

  return errors.length > 0 ? errors : summary
}

function buildMetricValues(summary: ParsedSummary): Record<string, number> {
  const hitCount = summary['Hit Count'] as number
  const missCount = summary['Miss Count'] as number
  const metricValues: Record<string, number> = {
    Accuracy: computeKovaaksAccuracy(hitCount, missCount),
  }

  for (const [field, rawValue] of Object.entries(summary)) {
    const metricName = mapKovaaksSummaryField(field)
    if (!metricName || typeof rawValue !== 'number') continue
    metricValues[metricName] = rawValue
  }

  return metricValues
}

function buildRawMetadata(summary: ParsedSummary): Record<string, unknown> {
  const metadata: Record<string, unknown> = {
    nativeSessionId: summary.Hash,
    sourceVersion: summary['Game Version'],
    challengeStart: summary['Challenge Start'],
    hitCount: summary['Hit Count'],
    missCount: summary['Miss Count'],
  }

  if (typeof summary['Fight Time'] === 'number') {
    metadata.fightTime = summary['Fight Time']
  }
  if (typeof summary['Damage Done'] === 'number') {
    metadata.damageDone = summary['Damage Done']
  }
  if (typeof summary['Pause Count'] === 'number') {
    metadata.pauseCount = summary['Pause Count']
  }
  if (typeof summary['Pause Duration'] === 'number') {
    metadata.pauseDuration = summary['Pause Duration']
  }

  return metadata
}

function buildCanonicalSession(
  filenameResult: Extract<
    ReturnType<typeof parseKovaaksFilename>,
    { ok: true }
  >,
  summary: ParsedSummary,
  parseWarnings: string[]
): CanonicalSession {
  const scenarioName = normalizeScenarioName(String(summary.Scenario))

  return {
    source: KOVAAKS_SOURCE,
    rawFileName: filenameResult.rawFileName,
    sourceSessionKey: buildKovaaksSourceSessionKey(
      filenameResult.filenameTimestamp,
      scenarioName
    ),
    sessionTimestamp: filenameResult.sessionTimestamp,
    sessionDate: formatKovaaksSessionDate(filenameResult.filenameTimestamp),
    scenarioName,
    metricValues: buildMetricValues(summary),
    ...(parseWarnings.length > 0 ? { parseWarnings } : {}),
    rawMetadata: buildRawMetadata(summary),
  }
}

/**
 * Parse a Kovaaks stats CSV export into canonical import session(s).
 */
export function parseKovaaksFile(
  fileName: string,
  fileContent: string
): ParsedFileResult {
  const filenameResult = parseKovaaksFilename(fileName)
  if (!filenameResult.ok) {
    return {
      ok: false,
      rawFileName: filenameResult.rawFileName,
      errors: [filenameResult.error],
    }
  }

  const sections = splitFileSections(fileContent)
  if (sections.length < 4) {
    return {
      ok: false,
      rawFileName: filenameResult.rawFileName,
      errors: [
        `Expected 4 CSV sections separated by blank lines, found ${sections.length}`,
      ],
    }
  }

  const summaryResult = parseSummarySection(sections[2])
  if (Array.isArray(summaryResult)) {
    return {
      ok: false,
      rawFileName: filenameResult.rawFileName,
      errors: summaryResult,
    }
  }

  const summary = summaryResult
  const parseWarnings: string[] = []
  const scenarioName = normalizeScenarioName(String(summary.Scenario))

  if (
    normalizeScenarioKey(scenarioName) !==
    normalizeScenarioKey(filenameResult.scenarioName)
  ) {
    parseWarnings.push(
      `Scenario name mismatch: filename "${filenameResult.scenarioName}" vs summary "${scenarioName}"`
    )
  }

  return {
    ok: true,
    sessions: [buildCanonicalSession(filenameResult, summary, parseWarnings)],
  }
}
