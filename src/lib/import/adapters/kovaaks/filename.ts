/**
 * Parses Kovaaks stat filenames:
 * `{Scenario Name} - Challenge - {YYYY.MM.DD-HH.MM.SS} Stats.csv`
 */

const KOVAAKS_FILENAME_PATTERN =
  /^(.+) - Challenge - (\d{4}\.\d{2}\.\d{2}-\d{2}\.\d{2}\.\d{2}) Stats\.csv$/

export type KovaaksFilenameParseSuccess = {
  ok: true
  rawFileName: string
  filenameTimestamp: string
  sessionTimestamp: Date
  scenarioName: string
  sourceSessionKey: string
}

export type KovaaksFilenameParseFailure = {
  ok: false
  rawFileName: string
  error: string
}

export type KovaaksFilenameParseResult =
  | KovaaksFilenameParseSuccess
  | KovaaksFilenameParseFailure

/**
 * Trim and collapse internal whitespace for display and DB scenario names.
 */
export function normalizeScenarioName(name: string): string {
  return name.trim().replace(/\s+/g, ' ')
}

/**
 * Normalized form used inside `sourceSessionKey` (case-insensitive dedup).
 */
export function normalizeScenarioKey(name: string): string {
  return normalizeScenarioName(name).toLowerCase()
}

/**
 * Primary Kovaaks session dedup key:
 * `{filenameTimestamp}|{normalizedScenarioKey}`.
 */
export function buildKovaaksSourceSessionKey(
  filenameTimestamp: string,
  scenarioName: string
): string {
  return `${filenameTimestamp}|${normalizeScenarioKey(scenarioName)}`
}

/**
 * Calendar date (`YYYY-MM-DD`) from a Kovaaks filename timestamp segment.
 */
export function formatKovaaksSessionDate(filenameTimestamp: string): string {
  const match = filenameTimestamp.match(/^(\d{4})\.(\d{2})\.(\d{2})-/)
  if (!match) {
    throw new Error(`Invalid Kovaaks filename timestamp: ${filenameTimestamp}`)
  }

  return `${match[1]}-${match[2]}-${match[3]}`
}

function parseFilenameTimestamp(timestamp: string): Date | null {
  const match = timestamp.match(
    /^(\d{4})\.(\d{2})\.(\d{2})-(\d{2})\.(\d{2})\.(\d{2})$/
  )
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null
  }

  const date = new Date(year, month - 1, day, hour, minute, second)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day ||
    date.getHours() !== hour ||
    date.getMinutes() !== minute ||
    date.getSeconds() !== second
  ) {
    return null
  }

  return date
}

/**
 * Extract session timing and scenario name from a Kovaaks stats filename.
 */
export function parseKovaaksFilename(
  fileName: string
): KovaaksFilenameParseResult {
  const baseName = fileName.split(/[/\\]/).pop() ?? fileName

  if (!baseName.toLowerCase().endsWith('.csv')) {
    return {
      ok: false,
      rawFileName: baseName,
      error: 'File must be a .csv Kovaaks stats export',
    }
  }

  const match = baseName.match(KOVAAKS_FILENAME_PATTERN)
  if (!match) {
    return {
      ok: false,
      rawFileName: baseName,
      error:
        'Filename must match: {Scenario Name} - Challenge - YYYY.MM.DD-HH.MM.SS Stats.csv',
    }
  }

  const rawScenarioName = match[1]
  const filenameTimestamp = match[2]
  const scenarioName = normalizeScenarioName(rawScenarioName)

  if (!scenarioName) {
    return {
      ok: false,
      rawFileName: baseName,
      error: 'Scenario name is empty',
    }
  }

  const sessionTimestamp = parseFilenameTimestamp(filenameTimestamp)
  if (!sessionTimestamp) {
    return {
      ok: false,
      rawFileName: baseName,
      error: `Invalid timestamp in filename: ${filenameTimestamp}`,
    }
  }

  return {
    ok: true,
    rawFileName: baseName,
    filenameTimestamp,
    sessionTimestamp,
    scenarioName,
    sourceSessionKey: buildKovaaksSourceSessionKey(
      filenameTimestamp,
      scenarioName
    ),
  }
}
