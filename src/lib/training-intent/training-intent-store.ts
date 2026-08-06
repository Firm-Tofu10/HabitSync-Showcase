import type { TrainingIntent } from './types'

const STORAGE_PREFIX = 'habitsync:training-intent'

export type TrainingIntentSelection = {
  habitId: string
  intent: TrainingIntent
  updatedAt: string
}

export type TrainingIntentStore = {
  getIntent(habitId: string): TrainingIntent
  setIntent(habitId: string, intent: TrainingIntent): TrainingIntentSelection
  /** Returns null when this habit has never persisted an intent selection. */
  peekIntent(habitId: string): TrainingIntent | null
}

const DEFAULT_INTENT: TrainingIntent = 'IMPROVE'

function storageKey(habitId: string): string {
  return `${STORAGE_PREFIX}:${habitId}`
}

function isTrainingIntent(value: string): value is TrainingIntent {
  return (
    value === 'WARMUP' ||
    value === 'IMPROVE' ||
    value === 'MAINTAIN' ||
    value === 'INTENSIVE'
  )
}

function readStoredSelection(habitId: string): TrainingIntent | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey(habitId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as TrainingIntentSelection
    return isTrainingIntent(parsed.intent) ? parsed.intent : null
  } catch {
    return null
  }
}

export const localTrainingIntentStore: TrainingIntentStore = {
  peekIntent(habitId) {
    return readStoredSelection(habitId)
  },

  getIntent(habitId) {
    return readStoredSelection(habitId) ?? DEFAULT_INTENT
  },

  setIntent(habitId, intent) {
    const selection: TrainingIntentSelection = {
      habitId,
      intent,
      updatedAt: new Date().toISOString(),
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(storageKey(habitId), JSON.stringify(selection))
    }
    return selection
  },
}

export function createInMemoryTrainingIntentStore(
  seed: Record<string, TrainingIntent> = {}
): TrainingIntentStore {
  const map = new Map(Object.entries(seed))

  return {
    peekIntent(habitId) {
      return map.has(habitId) ? (map.get(habitId) ?? null) : null
    },
    getIntent(habitId) {
      return map.get(habitId) ?? DEFAULT_INTENT
    },
    setIntent(habitId, intent) {
      map.set(habitId, intent)
      return {
        habitId,
        intent,
        updatedAt: new Date().toISOString(),
      }
    },
  }
}
