import type { ActivityArchetypeId } from '@/lib/archetypes/types'
import type { HabitExpectation } from '@/lib/habits/habit-expectation'
import { isWeeklyMinuteExpectation } from '@/lib/habits/habit-expectation-progress'

import type { ExpectationWindowSpec } from '../types'

/**
 * Translates a user-configured `HabitExpectation` into the canonical engine's
 * `ExpectationWindowSpec` — Consistency Contract C1/C2. Adapters call this so
 * cadence translation lives in one place instead of being re-derived per
 * archetype ("adapters simply translate configured expectations into the
 * canonical engine model").
 *
 * Returns `undefined` when the configured expectation has no day-count
 * evidence shape the canonical (window-based) streak can evaluate today:
 *
 * - `custom` frequency has no engine support yet (rejected at input time).
 * - Learning weekly **minute** expectations (`isWeeklyMinuteExpectation`)
 *   measure duration, not day-count. The canonical streak's evidence
 *   channel is "N qualifying days within the window" — wiring a minute
 *   target through unchanged would silently misrepresent a duration target
 *   as a day-count target. Documented gap, not a silent divergence: see
 *   `docs/architecture/system-specifications/consistency.md`.
 */
export function resolveExpectationWindowSpec(
  expectation: HabitExpectation,
  archetypeId: ActivityArchetypeId
): ExpectationWindowSpec | undefined {
  if (isWeeklyMinuteExpectation(expectation, archetypeId)) {
    return undefined
  }

  switch (expectation.frequency) {
    case 'daily':
      return { frequency: 'daily', targetCount: expectation.targetCount }
    case 'weekly':
      return { frequency: 'weekly', targetCount: expectation.targetCount }
    case 'workdays':
      // Health's own `evaluateWorkdaysExpectation` has no distinct calendar
      // semantics either (plain progressCount >= targetCount) — translate as
      // a weekly window with the same target so the canonical streak
      // evaluates "N qualifying days per calendar week," matching Health.
      return { frequency: 'weekly', targetCount: expectation.targetCount }
    case 'custom':
    default:
      return undefined
  }
}
