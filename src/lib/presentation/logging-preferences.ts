const LEARNING_DURATION_KEY = 'habitsync:learning-duration'
const AIM_MANUAL_KEY = 'habitsync:aim-manual-defaults'

export type AimManualDefaults = {
  scenario: string
  accuracy: string
  score: string
  kills: string
}

const DEFAULT_AIM_MANUAL: AimManualDefaults = {
  scenario: 'Training session',
  accuracy: '30',
  score: '8000',
  kills: '0',
}

function storageKey(prefix: string, habitId: string): string {
  return `${prefix}:${habitId}`
}

export function readRememberedStudyDuration(habitId: string, fallback: string): string {
  if (typeof window === 'undefined') {
    return fallback
  }

  try {
    return window.localStorage.getItem(storageKey(LEARNING_DURATION_KEY, habitId)) ?? fallback
  } catch {
    return fallback
  }
}

export function rememberStudyDuration(habitId: string, duration: string): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(storageKey(LEARNING_DURATION_KEY, habitId), duration)
  } catch {
    // ignore quota errors
  }
}

export function readAimManualDefaults(habitId: string): AimManualDefaults {
  if (typeof window === 'undefined') {
    return DEFAULT_AIM_MANUAL
  }

  try {
    const raw = window.localStorage.getItem(storageKey(AIM_MANUAL_KEY, habitId))
    if (!raw) {
      return DEFAULT_AIM_MANUAL
    }

    const parsed = JSON.parse(raw) as Partial<AimManualDefaults>
    return {
      scenario: parsed.scenario?.trim() || DEFAULT_AIM_MANUAL.scenario,
      accuracy: parsed.accuracy?.trim() || DEFAULT_AIM_MANUAL.accuracy,
      score: parsed.score?.trim() || DEFAULT_AIM_MANUAL.score,
      kills: parsed.kills?.trim() || DEFAULT_AIM_MANUAL.kills,
    }
  } catch {
    return DEFAULT_AIM_MANUAL
  }
}

export function rememberAimManualDefaults(habitId: string, values: AimManualDefaults): void {
  if (typeof window === 'undefined') {
    return
  }

  try {
    window.localStorage.setItem(storageKey(AIM_MANUAL_KEY, habitId), JSON.stringify(values))
  } catch {
    // ignore quota errors
  }
}
