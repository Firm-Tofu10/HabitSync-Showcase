import type { DailyContextEntry, DailyContextInput } from './daily-context'
import { createDailyContextEntry } from './daily-context'

const STORAGE_PREFIX = 'habitsync:daily-context'

export type DailyContextStore = {
  getEntry(habitId: string, date: string): DailyContextEntry | null
  listEntries(habitId: string): DailyContextEntry[]
  saveEntry(input: DailyContextInput): DailyContextEntry
  removeEntry(habitId: string, date: string): void
}

function storageKey(habitId: string): string {
  return `${STORAGE_PREFIX}:${habitId}`
}

function readAll(habitId: string): DailyContextEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(storageKey(habitId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as DailyContextEntry[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeAll(habitId: string, entries: DailyContextEntry[]): void {
  if (typeof window === 'undefined') return
  window.localStorage.setItem(storageKey(habitId), JSON.stringify(entries))
}

/** Client-side store — separate from training sessions; swappable for DB later. */
export const localDailyContextStore: DailyContextStore = {
  getEntry(habitId, date) {
    return readAll(habitId).find((entry) => entry.date === date) ?? null
  },

  listEntries(habitId) {
    return readAll(habitId).sort((a, b) => a.date.localeCompare(b.date))
  },

  saveEntry(input) {
    const entry = createDailyContextEntry(input)
    const existing = readAll(input.habitId).filter((item) => item.date !== input.date)
    writeAll(input.habitId, [...existing, entry])
    return entry
  },

  removeEntry(habitId, date) {
    writeAll(
      habitId,
      readAll(habitId).filter((entry) => entry.date !== date)
    )
  },
}

/** In-memory store for tests and server-side attribution without persistence. */
export function createInMemoryDailyContextStore(
  seed: DailyContextEntry[] = []
): DailyContextStore {
  const entries = [...seed]

  return {
    getEntry(habitId, date) {
      return (
        entries.find(
          (entry) => entry.habitId === habitId && entry.date === date
        ) ?? null
      )
    },
    listEntries(habitId) {
      return entries
        .filter((entry) => entry.habitId === habitId)
        .sort((a, b) => a.date.localeCompare(b.date))
    },
    saveEntry(input) {
      const entry = createDailyContextEntry(input)
      const index = entries.findIndex(
        (item) => item.habitId === input.habitId && item.date === input.date
      )
      if (index >= 0) {
        entries[index] = entry
      } else {
        entries.push(entry)
      }
      return entry
    },
    removeEntry(habitId, date) {
      const index = entries.findIndex(
        (entry) => entry.habitId === habitId && entry.date === date
      )
      if (index >= 0) entries.splice(index, 1)
    },
  }
}
