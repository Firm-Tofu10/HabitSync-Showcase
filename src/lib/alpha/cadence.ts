/** Presentation-only cadence presets — not investment strategy. */
export type AlphaCadencePreset = 'daily' | 'weekly' | 'workdays'

export type AlphaPortfolioCadence = {
  preset: AlphaCadencePreset
  daysPerWeek: number
}

const WEEKDAY_MONDAY0: Record<string, number> = {
  Monday: 0,
  Tuesday: 1,
  Wednesday: 2,
  Thursday: 3,
  Friday: 4,
  Saturday: 5,
  Sunday: 6,
}

export function cadencePresetToDaysPerWeek(preset: AlphaCadencePreset): number {
  switch (preset) {
    case 'daily':
      return 7
    case 'weekly':
      return 1
    case 'workdays':
      return 5
    default:
      return 5
  }
}

export function buildAlphaPortfolioCadence(preset: AlphaCadencePreset): AlphaPortfolioCadence {
  return {
    preset,
    daysPerWeek: cadencePresetToDaysPerWeek(preset),
  }
}

export type AlphaPortfolioCadenceMetadata = {
  portfolioCadence: AlphaPortfolioCadence
}

export function readPortfolioCadenceFromConfig(
  archetypeConfig: unknown
): AlphaPortfolioCadence | null {
  if (!archetypeConfig || typeof archetypeConfig !== 'object') {
    return null
  }

  const record = archetypeConfig as Record<string, unknown>
  const cadence = record.portfolioCadence
  if (!cadence || typeof cadence !== 'object') {
    return null
  }

  const cadenceRecord = cadence as Record<string, unknown>
  const preset = cadenceRecord.preset
  const daysPerWeek = cadenceRecord.daysPerWeek

  if (
    (preset === 'daily' || preset === 'weekly' || preset === 'workdays') &&
    typeof daysPerWeek === 'number' &&
    Number.isFinite(daysPerWeek)
  ) {
    return { preset, daysPerWeek }
  }

  return null
}

/** Monday = 0 … Sunday = 6 in the user's home timezone. */
export function readWeekdayMonday0InTimezone(dateKey: string, timezone: string): number {
  const [year, month, day] = dateKey.split('-').map(Number)
  if (!year || !month || !day) {
    return 0
  }

  const reference = new Date(Date.UTC(year, month - 1, day, 12, 0, 0))
  const weekdayName = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'long',
  }).format(reference)

  return WEEKDAY_MONDAY0[weekdayName] ?? 0
}

export function isWorkdayDateKey(dateKey: string, timezone: string): boolean {
  return readWeekdayMonday0InTimezone(dateKey, timezone) <= 4
}

/**
 * Whether a habit should appear on today's action dashboard.
 * Presentation-only — does not alter consistency or health engines.
 */
export function isPortfolioCadenceExpectedOnDate(
  cadence: AlphaPortfolioCadence | null,
  dateKey: string,
  timezone: string
): boolean {
  if (!cadence) {
    return true
  }

  switch (cadence.preset) {
    case 'workdays':
      return isWorkdayDateKey(dateKey, timezone)
    case 'daily':
    case 'weekly':
    default:
      return true
  }
}

export function isHabitCadenceExpectedOnDate(
  archetypeConfig: unknown,
  dateKey: string,
  timezone: string
): boolean {
  return isPortfolioCadenceExpectedOnDate(
    readPortfolioCadenceFromConfig(archetypeConfig),
    dateKey,
    timezone
  )
}
