/**
 * Habit Day Requirement Evaluation — stable evaluation contract.
 *
 * Spec: docs/architecture/habit-day-requirement-evaluation.md
 * ADR: docs/architecture/design-decisions.md#adr-029
 *
 * Owns evaluation only. Does not own presentation, badges, Focus routing, or UI copy.
 */

export const HABIT_DAY_REQUIREMENT_EVALUATION_VERSION =
  'habit-day-requirement-evaluation-v1' as const

/** Temporal scope owned by this producer. Period scopes are out of band. */
export type HabitDayRequirementTemporalScope = 'habit_day'

/**
 * Conceptual success shape for a Habit Day–scoped requirement.
 * Open-ended; Stage 2 bridges from singular HabitExpectation.
 */
export type HabitDayRequirementKind =
  | 'habit_day_success'
  | 'habit_day_volume'
  | 'habit_day_outcome'

export type HabitDayRequirementStatus =
  | 'satisfied'
  | 'unsatisfied'
  | 'impossible'

/**
 * Aggregate Habit Day status.
 *
 * - `complete` — every Habit Day–scoped requirement is satisfied
 * - `incomplete` — at least one is unsatisfied or impossible
 * - `not_applicable` — inventory is empty (no Habit Day–scoped requirements);
 *   not vacuous complete (product freeze / ADR-029)
 */
export type HabitDayAggregateStatus = 'complete' | 'incomplete' | 'not_applicable'

/** Stable reason keys — consumers own wording. */
export type HabitDayCompletionReasonKey =
  | 'all_habit_day_requirements_satisfied'
  | 'unsatisfied_requirements_remain'
  | 'impossible_requirements_remain'
  | 'no_habit_day_requirements'

export type HabitDayEvidenceSource =
  | 'consistency_streak'
  | 'checkoff_outcome'
  | 'activity_date'
  | 'none'

/** Configured Habit Day–scoped requirement (inventory row). */
export type HabitDayRequirement = {
  id: string
  temporalScope: HabitDayRequirementTemporalScope
  kind: HabitDayRequirementKind
  /** Optional target for progress (e.g. 1 successful Habit Day). */
  targetCount: number
  /**
   * Provenance while config remains singular HabitExpectation.
   * Multi-requirement configuration will supply stable requirement ids later.
   */
  source: 'habit_expectation_bridge'
  sourceFrequency: 'daily' | 'workdays'
}

export type HabitDayRequirementProgress = {
  progressCount: number
  targetCount: number
}

export type HabitDayRequirementEvidenceSummary = {
  source: HabitDayEvidenceSource
  /** Compact machine-readable notes for explainability / debug. */
  notes?: Record<string, string | number | boolean | null>
}

/** Per-requirement evaluation result. */
export type HabitDayRequirementResult = {
  requirement: HabitDayRequirement
  status: HabitDayRequirementStatus
  progress?: HabitDayRequirementProgress
  evidence: HabitDayRequirementEvidenceSummary
}

/**
 * Authoritative Habit Day Requirement Evaluation result.
 * Completed Today (product) ≡ `habitDayComplete` for the current Habit Day reference.
 */
export type HabitDayRequirementEvaluation = {
  habitId: string
  archetypeId: string
  referenceDate: string
  engineVersion: typeof HABIT_DAY_REQUIREMENT_EVALUATION_VERSION

  /** Habit Day–scoped requirement inventory evaluated (may be empty). */
  requirements: HabitDayRequirement[]

  /** Per-requirement results (same order as inventory). */
  results: HabitDayRequirementResult[]

  satisfied: HabitDayRequirementResult[]
  unsatisfied: HabitDayRequirementResult[]
  impossible: HabitDayRequirementResult[]

  /** True only when inventory is non-empty and every requirement is satisfied. */
  habitDayComplete: boolean
  aggregateStatus: HabitDayAggregateStatus
  completionReasonKey: HabitDayCompletionReasonKey
}

/** Evidence inputs — not success. Supplied by adapters / platform summary. */
export type HabitDayRequirementEvidence = {
  lastActiveDate?: string | null
  consistencyStreak?: {
    frequency: string
    currentWindowSatisfied: boolean
    currentWindowProgressCount?: number
    targetCount?: number
  } | null
  checkoffDayOutcome?: 'yes' | 'no' | null
}
