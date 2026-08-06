import type { HabitExpectation } from './habit-expectation'
import { resolveHabitExpectation } from './habit-expectation-defaults'

export type ExpectationProgressPresentation = {
  weeklyTargetMinutes: number
  actualMinutes: number
  /** Unclamped percentage — may exceed 100 when over target. */
  percent: number
  ratioLabel: string
  percentLabel: string
}

/**
 * Converts a habit expectation into a weekly study-minute target.
 *
 * Only valid for Learning **minute** expectations (`isWeeklyMinuteExpectation`).
 * Weekly session expectations (`targetCount < 15`) must not use this path for
 * Overview progress — use Health `expectationEvaluation` / study-day progress instead.
 *
 * Mapping when minute-mode applies:
 * - weekly → minutes per week
 * - daily → minutes per day (× 7 for weekly progress)
 * - workdays → minutes per workday (× 5 for weekly progress)
 */
export function expectationToWeeklyStudyMinutes(expectation: HabitExpectation): number {
  switch (expectation.frequency) {
    case 'weekly':
      return expectation.targetCount
    case 'daily':
      return expectation.targetCount * 7
    case 'workdays':
      return expectation.targetCount * 5
    case 'custom':
    default:
      return expectation.targetCount
  }
}

/** Canonical weekly study target from habit expectation — presentation source of truth. */
export function resolveHabitWeeklyStudyGoalMinutes(input: {
  habitName: string
  archetypeConfig: unknown
}): number {
  const expectation = resolveHabitExpectation(input.archetypeConfig, input.habitName)
  return expectationToWeeklyStudyMinutes(expectation)
}

/** @deprecated Use resolveHabitWeeklyStudyGoalMinutes — kept as learning module alias. */
export function resolveWeeklyStudyGoalMinutes(input: {
  habitName: string
  archetypeConfig: unknown
}): number {
  return resolveHabitWeeklyStudyGoalMinutes(input)
}

/**
 * Canonical, engine-shared expectation-success predicate.
 *
 * A single boolean atom — was the configured target reached for this occurrence
 * or window? Both Habit Health (current-window evaluation in `expectation-health.ts`)
 * and the Consistency Engine's canonical streak (`expectation-streak.ts`) call this
 * so "success" has exactly one definition platform-wide, per the frozen Consistency
 * Contract (docs/architecture/system-specifications/consistency.md § C3, C10).
 *
 * Deliberately permissive of overachievement — `progressCount` may exceed
 * `targetCount` and the predicate still returns true; it never distinguishes
 * "met" from "exceeded" because streak/success progression must not scale with
 * magnitude (Contract C5).
 */
export function isExpectationWindowSatisfied(
  progressCount: number,
  targetCount: number
): boolean {
  return progressCount >= targetCount
}

/**
 * When the Consistency Engine has computed a canonical (window-based) Streak
 * for a habit, its `currentWindowSatisfied` is the authoritative answer to
 * "is the current expectation window satisfied" — Model A (immediate
 * satisfaction), evidence-vs-success already resolved by the engine
 * (Consistency Contract § Engine Ownership: Consistency owns expectation
 * evaluation, streak calculation, and success determination).
 *
 * Guards a documented evidence-shape gap for weekly/workdays cadences: the
 * canonical Streak counts qualifying *days* within a window (see
 * `expectation-streak.ts`), but archetypes that allow multiple sessions on
 * the same calendar day — e.g. a custom checkoff habit with a weekly
 * session-count target, logged three times in one sitting — can satisfy a
 * weekly target on a single calendar day. There, the canonical Streak
 * legitimately *under-counts* relative to session-based evaluation
 * (day-count < session-count), so:
 *
 * - Daily windows have no session-vs-day ambiguity (a window IS a day) — the
 *   canonical Streak is fully authoritative, in both directions.
 * - Weekly / workdays / monthly: a canonical "satisfied" is always trusted
 *   (qualifying days are a subset of qualifying sessions, so it can never
 *   over-count); a canonical "not yet satisfied" is *not* trusted outright —
 *   callers fall back to their own legacy (session-aware) signal rather than
 *   silently re-opening a session-target habit legacy evaluation already
 *   correctly counted as met.
 *
 * Returns `undefined` — not `false` — whenever the engine's signal isn't
 * safe to treat as definitive, so callers can distinguish "the engine says
 * no" from "the engine has no (trustworthy) opinion" and fall back to their
 * own legacy signal instead of silently treating "no signal" as "not
 * satisfied".
 */
export function resolveCanonicalWindowSatisfaction(habitConsistency: {
  consistencyStreak?: { frequency: string; currentWindowSatisfied: boolean }
}): boolean | undefined {
  const streak = habitConsistency.consistencyStreak
  if (!streak) {
    return undefined
  }
  if (streak.frequency === 'daily' || streak.currentWindowSatisfied) {
    return streak.currentWindowSatisfied
  }
  return undefined
}

/**
 * Whether a configured expectation measures weekly *duration* (minutes)
 * rather than day/session count — currently only Learning's high-target
 * weekly expectations (e.g. Boot.dev, 120 min/week). Shared so Health,
 * goal evidence, and Consistency's expectation-window translation agree on
 * exactly one evidence shape per habit; previously duplicated independently
 * in `health/expectation-health.ts` and `goals/goal-health-expectation-evidence.ts`.
 */
export function isWeeklyMinuteExpectation(
  expectation: HabitExpectation,
  archetypeId: string
): boolean {
  return (
    expectation.frequency === 'weekly' &&
    archetypeId === 'learning' &&
    expectation.targetCount >= 15
  )
}

export function computeExpectationProgressPercent(
  actualMinutes: number,
  weeklyTargetMinutes: number
): number {
  if (weeklyTargetMinutes <= 0) {
    return 0
  }

  return Math.round((actualMinutes / weeklyTargetMinutes) * 100)
}

export function computeExpectationProgressPresentation(input: {
  actualMinutes: number
  weeklyTargetMinutes: number
}): ExpectationProgressPresentation {
  const percent = computeExpectationProgressPercent(
    input.actualMinutes,
    input.weeklyTargetMinutes
  )

  return {
    weeklyTargetMinutes: input.weeklyTargetMinutes,
    actualMinutes: input.actualMinutes,
    percent,
    ratioLabel: `${input.actualMinutes} / ${input.weeklyTargetMinutes} min`,
    percentLabel: `${percent}%`,
  }
}

/**
 * Future extension point (not implemented):
 *
 * Configured Expectation → Actual Performance → Long-term Trend → Recommendation Engine
 * → optional prompt: "You're consistently exceeding this goal. Increase your weekly target?"
 *
 * Recommendations must always require explicit user approval. The stored habitExpectation
 * remains authoritative until the user chooses to change it.
 */
