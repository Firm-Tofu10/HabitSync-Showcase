/**
 * Persists the last evaluated Habit Health score per habit for daily rate limiting.
 *
 * Ownership: Health Engine module.
 * Lifecycle: peek before evaluate → pass as previousHealthScore → persist healthScore after.
 * Not a second source of truth — healthScore on HabitHealthResult remains authoritative.
 *
 * Storage: browser localStorage (client). SSR / tests use null previous unless an
 * in-memory store is injected — same pattern as training-intent-store.
 */

const STORAGE_PREFIX = 'habitsync:habit-health-score'

export type HabitHealthScoreRecord = {
  habitId: string
  /** Score for `referenceDate` (most recently evaluated day). */
  healthScore: number
  referenceDate: string
  /** Score from the day before `referenceDate`, when known. */
  priorHealthScore: number | null
  priorReferenceDate: string | null
  updatedAt: string
}

export type HabitHealthScoreStore = {
  /**
   * Historical context for rate limiting on `referenceDate`.
   * Returns null on first evaluation or when no earlier-day score exists.
   */
  peekPreviousHealthScore(habitId: string, referenceDate: string): number | null
  /** Persist the authoritative current healthScore for this evaluation day. */
  persistHealthScore(
    habitId: string,
    referenceDate: string,
    healthScore: number
  ): HabitHealthScoreRecord
  /** Test/debug read of the full record. */
  peekRecord?(habitId: string): HabitHealthScoreRecord | null
}

function storageKey(habitId: string): string {
  return `${STORAGE_PREFIX}:${habitId}`
}

function isValidScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100
}

function isDateKey(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function readRecord(habitId: string): HabitHealthScoreRecord | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(storageKey(habitId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<HabitHealthScoreRecord>
    if (
      parsed.habitId !== habitId ||
      !isValidScore(parsed.healthScore) ||
      !isDateKey(parsed.referenceDate)
    ) {
      return null
    }
    return {
      habitId,
      healthScore: parsed.healthScore,
      referenceDate: parsed.referenceDate,
      priorHealthScore: isValidScore(parsed.priorHealthScore) ? parsed.priorHealthScore : null,
      priorReferenceDate: isDateKey(parsed.priorReferenceDate)
        ? parsed.priorReferenceDate
        : null,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    }
  } catch {
    return null
  }
}

function writeRecord(record: HabitHealthScoreRecord): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(storageKey(record.habitId), JSON.stringify(record))
  } catch {
    // Quota / private mode — fail soft; rate limiting simply no-ops.
  }
}

function resolvePreviousFromRecord(
  record: HabitHealthScoreRecord | null,
  referenceDate: string
): number | null {
  if (!record) return null
  if (record.referenceDate < referenceDate) {
    return record.healthScore
  }
  if (record.referenceDate === referenceDate) {
    return record.priorHealthScore
  }
  return null
}

function nextRecord(
  habitId: string,
  referenceDate: string,
  healthScore: number,
  existing: HabitHealthScoreRecord | null
): HabitHealthScoreRecord {
  const updatedAt = new Date().toISOString()

  if (!existing) {
    return {
      habitId,
      healthScore,
      referenceDate,
      priorHealthScore: null,
      priorReferenceDate: null,
      updatedAt,
    }
  }

  if (referenceDate > existing.referenceDate) {
    return {
      habitId,
      healthScore,
      referenceDate,
      priorHealthScore: existing.healthScore,
      priorReferenceDate: existing.referenceDate,
      updatedAt,
    }
  }

  if (referenceDate === existing.referenceDate) {
    return {
      ...existing,
      healthScore,
      updatedAt,
    }
  }

  // Older evaluation — do not regress the store.
  return existing
}

export const localHabitHealthScoreStore: HabitHealthScoreStore = {
  peekPreviousHealthScore(habitId, referenceDate) {
    return resolvePreviousFromRecord(readRecord(habitId), referenceDate)
  },

  persistHealthScore(habitId, referenceDate, healthScore) {
    const existing = readRecord(habitId)
    const record = nextRecord(habitId, referenceDate, healthScore, existing)
    writeRecord(record)
    return record
  },

  peekRecord(habitId) {
    return readRecord(habitId)
  },
}

export function createInMemoryHabitHealthScoreStore(
  seed: HabitHealthScoreRecord[] = []
): HabitHealthScoreStore {
  const map = new Map(seed.map((entry) => [entry.habitId, entry]))

  return {
    peekPreviousHealthScore(habitId, referenceDate) {
      return resolvePreviousFromRecord(map.get(habitId) ?? null, referenceDate)
    },

    persistHealthScore(habitId, referenceDate, healthScore) {
      const record = nextRecord(habitId, referenceDate, healthScore, map.get(habitId) ?? null)
      map.set(habitId, record)
      return record
    },

    peekRecord(habitId) {
      return map.get(habitId) ?? null
    },
  }
}

/**
 * Peek → evaluate → persist. Engine formulas unchanged; store supplies historical context only.
 */
export function evaluateWithHealthScorePersistence(
  habitId: string,
  referenceDate: string,
  evaluate: (previousHealthScore: number | null) => import('./types').HabitHealthResult,
  store: HabitHealthScoreStore = localHabitHealthScoreStore
): import('./types').HabitHealthResult {
  const previousHealthScore = store.peekPreviousHealthScore(habitId, referenceDate)
  const result = evaluate(previousHealthScore)
  store.persistHealthScore(habitId, referenceDate, result.healthScore)
  return result
}
