import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { UserTimeSettings } from '@/lib/logs'

import type { ExpectationWindowFrequency } from './expectation-window'

export type FrequencySpec = {
  /** Target active days per 7-day week (e.g. 5 for aim training). */
  daysPerWeek: number
}

/**
 * Configured expectation window shape — Consistency Contract C1/C2. Optional and
 * additive: when omitted, the engine computes Active Streak only (unchanged
 * behavior). When provided, the engine additionally computes the canonical,
 * window-based Streak (`ConsistencyResult.consistencyStreak`).
 */
export type ExpectationWindowSpec = {
  frequency: ExpectationWindowFrequency
  targetCount: number
}

export type ConsistencyEvaluationContext = {
  referenceDate: string
  habitId: string
  archetypeId: ActivityArchetypeId
  intendedFrequency: FrequencySpec
  timeSettings?: UserTimeSettings
  /** When true, current streak requires reference day active. Default false in engine. */
  requireToday?: boolean
  /**
   * Bounds the ADR-002 today-inactive fallback for Active Streak. Default 1.
   * See `ConsistencyStreakOptions.maxFallbackGapDays` in `streak.ts`.
   */
  maxFallbackGapDays?: number
  /** Configured expectation window — opt in to the canonical Streak (C1/C2/C4). */
  expectationWindow?: ExpectationWindowSpec
}

export type ConsistencyStreakVariantInput = {
  id: string
  labelKey: string
  activeDateKeys: string[]
}

export type HabitConsistencySignals = {
  performedDateKeys: string[]
  activeDateKeys?: string[]
  streakVariants?: ConsistencyStreakVariantInput[]
  /**
   * System-generated vacation/capacity-pause days for this habit — distinct
   * from evidence (Contract C9). Never fabricated log data; supplied by the
   * caller composing signals from capacity events. Optional and additive —
   * consulted by Active Streak (day walk) and by canonical window Streak when
   * `expectationWindow` is present.
   */
  vacationDateKeys?: string[]
  /**
   * Evidence used specifically for the canonical (window-based) Streak, when
   * it differs from Active Streak's day-count evidence (Contract C3:
   * evidence vs success). Falls back to `activeDateKeys`/`performedDateKeys`
   * when omitted — fully backward compatible.
   *
   * Example: Water's Active Streak counts any logged day (evidence), but the
   * canonical Streak must only count days the configured daily goal was met
   * (success) — "drinking 32oz of a 64oz target records evidence but does
   * not satisfy the expectation."
   */
  expectationEvidenceDateKeys?: string[]
}

export type StreakVariantResult = {
  id: string
  labelKey: string
  currentStreak: number
  longestStreak: number
}

export type ConsistencyMetricComponent = {
  id: string
  labelKey: string
  rawValue: number
  explanation: string
}

export type ConsistencyEvidence = {
  evaluatedAt: string
  primaryActiveDayCount: number
  components: ConsistencyMetricComponent[]
  inputsSummary: Record<string, number | string | null>
}

/**
 * Canonical (window-based) streak output — Consistency Contract C4. Additive;
 * only present when the caller supplies `ConsistencyEvaluationContext.expectationWindow`.
 * See `expectation-streak.ts` for the evaluation semantics (Model A, vacation
 * transparency, overachievement-safety).
 */
export type ConsistencyStreakResult = {
  frequency: ExpectationWindowFrequency
  targetCount: number
  currentStreak: number
  longestStreak: number
  currentWindowSatisfied: boolean
  currentWindowProgressCount: number
  vacationWindowsExcluded: number
}

export type ConsistencyResult = {
  habitId: string
  archetypeId: ActivityArchetypeId
  referenceDate: string

  /**
   * Active Streak — consecutive calendar days with activity (ADR-002, cadence-blind).
   * Vacation days from `vacationDateKeys` pause progression without breaking the
   * streak (Contract C9); they are not counted as active days.
   */
  currentStreak: number
  longestStreak: number

  attendanceRate7d: number
  attendanceRate30d: number
  attendanceRate90d: number
  longTermConsistencyScore: number

  activeDaysThisWeek: number
  activeDaysThisMonth: number

  averageGapDays: number | null
  longestGapDays30d: number
  daysSinceLastActive: number | null
  lastActiveDate: string | null

  streakVariants?: StreakVariantResult[]

  /**
   * Canonical Streak — consecutive successfully-fulfilled expectation windows
   * (Contract C4). Present only when `expectationWindow` was supplied in the
   * evaluation context; `undefined` otherwise (no behavior change for existing
   * consumers that never opt in).
   */
  consistencyStreak?: ConsistencyStreakResult

  /** 0–100 data sufficiency from active-day volume in the 90-day window. */
  confidence: number

  evidence: ConsistencyEvidence

  engineVersion: string
}

export const CONSISTENCY_ENGINE_VERSION = 'consistency-v1'

export const LONG_TERM_CONSISTENCY_WEIGHTS = {
  rate7d: 0.15,
  rate30d: 0.35,
  rate90d: 0.5,
} as const
