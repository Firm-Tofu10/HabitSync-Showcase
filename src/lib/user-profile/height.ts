import type { UserProfile } from './types'

const CM_PER_IN = 2.54
const IN_PER_FT = 12

/** Detect IANA timezone from browser APIs. */
export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function imperialHeightToInches(feet: number, inches: number): number {
  return normalizeImperialHeightParts(feet, inches).totalInches
}

export type ImperialHeightParts = {
  feet: number
  inches: number
  totalInches: number
}

/** Normalize feet/inches into canonical 0–11 inch remainder. */
export function normalizeImperialHeightParts(feet: number, inches: number): ImperialHeightParts {
  const safeFeet = Number.isFinite(feet) ? Math.max(0, Math.floor(feet)) : 0
  const safeInches = Number.isFinite(inches) ? Math.max(0, inches) : 0
  const totalInches = safeFeet * IN_PER_FT + safeInches
  const feetOut = Math.floor(totalInches / IN_PER_FT)
  const inchesOut = totalInches - feetOut * IN_PER_FT

  return {
    feet: feetOut,
    inches: inchesOut,
    totalInches,
  }
}

export function inchesToFeetInches(totalInches: number): { feet: number; inches: number } {
  const normalized = normalizeImperialHeightParts(0, Math.max(0, Math.round(totalInches)))
  return { feet: normalized.feet, inches: normalized.inches }
}

export function formatImperialHeightFieldValues(totalInches: number | undefined): {
  feet: string
  inches: string
} {
  if (totalInches === undefined || totalInches <= 0) {
    return { feet: '', inches: '' }
  }

  const { feet, inches } = inchesToFeetInches(totalInches)
  return {
    feet: String(feet),
    inches: String(inches),
  }
}

export function parseImperialHeightFieldValues(
  feetText: string,
  inchesText: string
): ImperialHeightParts | null {
  if (feetText.trim() === '' && inchesText.trim() === '') {
    return null
  }

  const feet = feetText.trim() === '' ? 0 : Number(feetText)
  const inches = inchesText.trim() === '' ? 0 : Number(inchesText)

  if (!Number.isFinite(feet) || !Number.isFinite(inches) || feet < 0 || inches < 0) {
    return null
  }

  return normalizeImperialHeightParts(feet, inches)
}

export function formatHeightForDisplay(profile: UserProfile): string | null {
  if (profile.height === undefined || profile.height <= 0) {
    return null
  }

  if (profile.preferredUnits === 'imperial') {
    const { feet, inches } = inchesToFeetInches(profile.height)
    return `${feet}' ${inches}"`
  }

  return `${Math.round(profile.height)} cm`
}

export function convertHeightForUnitChange(
  height: number | undefined,
  fromUnits: UserProfile['preferredUnits'],
  toUnits: UserProfile['preferredUnits']
): number | undefined {
  if (height === undefined || height <= 0 || fromUnits === toUnits) {
    return height
  }

  if (fromUnits === 'metric' && toUnits === 'imperial') {
    return height / CM_PER_IN
  }

  if (fromUnits === 'imperial' && toUnits === 'metric') {
    return height * CM_PER_IN
  }

  return height
}

export function ensureProfileTimezone(profile: UserProfile): UserProfile {
  if (profile.timezone) {
    return profile
  }

  if (typeof window === 'undefined') {
    return profile
  }

  return {
    ...profile,
    timezone: detectBrowserTimezone(),
  }
}
